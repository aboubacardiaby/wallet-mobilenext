import { useState, useEffect } from 'react'
import {
  View, Text, TextInput, TouchableOpacity,
  StyleSheet, KeyboardAvoidingView, Platform, ScrollView,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useNavigation, useRoute } from '@react-navigation/native'
import Toast from 'react-native-toast-message'
import { ShieldCheck } from 'lucide-react-native'
import api from '../api/client'
import { useAuth } from '../context/AuthContext'
import Spinner from '../components/Spinner'

const RESEND_AFTER = 30   // seconds; the API refuses another code before that

export default function VerifyOTPScreen() {
  const insets = useSafeAreaInsets()
  const navigation = useNavigation()
  const params = useRoute().params || {}
  const { saveSession } = useAuth()
  const [code, setCode] = useState(String(params.otp ?? ''))   // only a development API sends it
  const [loading, setLoading] = useState(false)
  const [wait, setWait] = useState(RESEND_AFTER)

  useEffect(() => { if (!params.phone_number) navigation.navigate('Register') }, [])

  useEffect(() => {
    if (!wait) return
    const timer = setTimeout(() => setWait(n => n - 1), 1000)
    return () => clearTimeout(timer)
  }, [wait])

  const submit = async () => {
    if (code.length < 6) return Toast.show({ type: 'error', text1: 'Enter the 6-digit code' })
    setLoading(true)
    try {
      const { data } = await api.post('/auth/verify-otp', {
        phone_number: params.phone_number,
        code,
        user_type:     params.user_type     || 'receiver',
        home_currency: params.home_currency || 'XOF',
        full_name:     params.full_name     || '',
        home_country:  params.home_country  || '',
      })
      // Signed in from here on, so closing the app before choosing a PIN loses nothing:
      // has_pin: false makes the navigation ask for one.
      await saveSession(data.token, {
        id: data.user_id,
        phone_number: params.phone_number,
        full_name:     params.full_name     || '',
        user_type:     params.user_type     || 'receiver',
        country:       params.home_country  || '',
        home_currency: params.home_currency || '',
        has_pin: false,
      }, data.refresh_token)
    } catch (err) {
      Toast.show({ type: 'error', text1: err.response ? err.response.data?.detail || 'Invalid code' : 'No answer from the server. Try again.' })
    } finally {
      setLoading(false)
    }
  }

  const resend = async () => {
    setWait(RESEND_AFTER)
    try {
      const { data } = await api.post('/auth/register', {
        phone_number: params.phone_number, country_code: params.country_code || '', full_name: params.full_name || '',
      })
      setCode(String(data.debug_otp ?? ''))
      Toast.show({ type: 'success', text1: 'New code sent. Older codes no longer work.' })
    } catch (err) {
      Toast.show({ type: 'error', text1: err.response?.data?.detail || 'Could not send a new code' })
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: '#F9FAFB' }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={[s.container, { paddingTop: insets.top + 32, paddingBottom: insets.bottom + 24 }]} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <View style={s.iconWrap}>
          <View style={s.iconBox}>
            <ShieldCheck size={32} color="#fff" />
          </View>
          <Text style={s.title}>Enter the code</Text>
          <Text style={s.sub}>We sent a 6-digit code to</Text>
          <Text style={s.phone}>{params.phone_number}</Text>
        </View>

        {/* One field, so that pasting and the phone's "code from Messages" work. */}
        <TextInput
          style={s.input} placeholder="••••••" placeholderTextColor="#D1D5DB" accessibilityLabel="Code from the SMS"
          value={code} onChangeText={v => setCode(v.replace(/\D/g, '').slice(0, 6))} onSubmitEditing={submit}
          keyboardType="number-pad" textContentType="oneTimeCode" autoComplete={Platform.OS === 'android' ? 'sms-otp' : 'one-time-code'}
          autoFocus
        />

        <TouchableOpacity style={[s.btn, loading && s.btnDisabled]} onPress={submit} disabled={loading}>
          {loading ? <Spinner size="sm" color="#fff" /> : <Text style={s.btnText}>Verify</Text>}
        </TouchableOpacity>
        <TouchableOpacity style={s.link} onPress={resend} disabled={wait > 0}>
          <Text style={[s.linkText, wait > 0 && { color: '#9CA3AF' }]}>{wait > 0 ? `New code in ${wait} s` : 'Send a new code'}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={s.link} onPress={() => navigation.navigate('Register')}>
          <Text style={s.linkText}>Change the number</Text>
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  )
}

const s = StyleSheet.create({
  container:   { flexGrow: 1, justifyContent: 'center', paddingHorizontal: 24 },
  iconWrap:    { alignItems: 'center', marginBottom: 32 },
  iconBox:     { width: 64, height: 64, backgroundColor: '#22C55E', borderRadius: 20, alignItems: 'center', justifyContent: 'center', marginBottom: 16 },
  title:       { fontSize: 24, fontWeight: '700', color: '#111827' },
  sub:         { fontSize: 14, color: '#6B7280', marginTop: 4, textAlign: 'center' },
  phone:       { fontSize: 15, fontWeight: '700', color: '#374151', marginTop: 4 },
  input:       { borderWidth: 2, borderColor: '#E5E7EB', borderRadius: 14, paddingVertical: 14, fontSize: 28, fontWeight: '700', letterSpacing: 12, textAlign: 'center', color: '#111827', backgroundColor: '#fff', marginBottom: 24 },
  btn:         { backgroundColor: '#4F46E5', borderRadius: 14, paddingVertical: 15, alignItems: 'center' },
  btnDisabled: { opacity: 0.7 },
  btnText:     { color: '#fff', fontSize: 16, fontWeight: '700' },
  link:        { alignItems: 'center', paddingVertical: 12, marginTop: 4 },
  linkText:    { fontSize: 14, fontWeight: '600', color: '#4F46E5' },
})
