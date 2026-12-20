import { useState } from 'react'
import {
  View, Text, TextInput, TouchableOpacity,
  StyleSheet, KeyboardAvoidingView, Platform, ScrollView,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useNavigation } from '@react-navigation/native'
import Toast from 'react-native-toast-message'
import { ArrowLeft, Lock } from 'lucide-react-native'
import api from '../api/client'
import { paymentError } from '../utils/payments'
import { useAuth } from '../context/AuthContext'
import Spinner from '../components/Spinner'

// The first PIN, right after sign-up, or a new one from the profile.
export default function SetPINScreen() {
  const insets = useSafeAreaInsets()
  const navigation = useNavigation()
  const { user, refreshProfile, logout } = useAuth()
  const [first] = useState(user?.has_pin === false)
  const [currentPin, setCurrentPin] = useState('')
  const [pin, setPin] = useState('')
  const [confirmPin, setConfirmPin] = useState('')
  const [loading, setLoading] = useState(false)

  const submit = async () => {
    if (!first && currentPin.length < 4) return Toast.show({ type: 'error', text1: 'Enter your current PIN' })
    if (!/^\d{4}$/.test(pin)) return Toast.show({ type: 'error', text1: 'PIN must be 4 digits' })
    if (pin !== confirmPin) return Toast.show({ type: 'error', text1: 'PINs do not match' })
    if (pin === currentPin) return Toast.show({ type: 'error', text1: 'Choose a different PIN' })
    setLoading(true)
    try {
      await api.post('/user/pin', { pin, confirm_pin: confirmPin, ...(first ? {} : { current_pin: currentPin }) })
      Toast.show({ type: 'success', text1: first ? 'PIN set. Welcome!' : 'PIN changed' })
      if (!first) return navigation.goBack()
      // The profile now says has_pin, and the navigation opens the wallet.
      if (!(await refreshProfile())) Toast.show({ type: 'error', text1: 'No connection. Press Set PIN again.' })
    } catch (err) {
      Toast.show({ type: 'error', text1: err.response ? paymentError(err, 'Failed to set PIN') : 'No answer from the server. Try again.' })
      if (first) refreshProfile()   // an earlier try may have worked although its answer was lost
    } finally { setLoading(false) }
  }

  const field = (label, value, onChange, autoFocus) => (
    <>
      <Text style={s.label}>{label}</Text>
      <TextInput
        style={s.input} placeholder="••••" placeholderTextColor="#9CA3AF" accessibilityLabel={label}
        secureTextEntry keyboardType="number-pad" autoComplete="off" maxLength={label === 'Current PIN' ? 6 : 4}
        autoFocus={autoFocus} value={value} onChangeText={onChange}
      />
    </>
  )

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: '#F9FAFB' }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={[s.container, { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 24 }]} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        {!first && (
          <TouchableOpacity onPress={() => navigation.goBack()} style={s.backBtn} accessibilityLabel="Back">
            <ArrowLeft size={20} color="#374151" />
          </TouchableOpacity>
        )}
        <View style={s.iconWrap}>
          <View style={s.iconBox}>
            <Lock size={32} color="#fff" />
          </View>
          <Text style={s.title}>{first ? 'Set Your PIN' : 'Change Your PIN'}</Text>
          <Text style={s.sub}>You need this 4-digit PIN to sign in and to send money. Tell it to nobody.</Text>
        </View>

        {!first && field('Current PIN', currentPin, setCurrentPin, true)}
        {field(first ? 'PIN' : 'New PIN', pin, setPin, first)}
        {field('Confirm PIN', confirmPin, setConfirmPin)}

        <TouchableOpacity style={[s.btn, loading && s.btnDisabled]} onPress={submit} disabled={loading}>
          {loading ? <Spinner size="sm" color="#fff" /> : <Text style={s.btnText}>{first ? 'Set PIN' : 'Change PIN'}</Text>}
        </TouchableOpacity>
        {first && <TouchableOpacity onPress={logout} style={s.link}><Text style={s.linkText}>Sign out</Text></TouchableOpacity>}
      </ScrollView>
    </KeyboardAvoidingView>
  )
}

const s = StyleSheet.create({
  container:   { flexGrow: 1, paddingHorizontal: 24 },
  backBtn:     { width: 36, height: 36, borderRadius: 12, backgroundColor: '#F3F4F6', alignItems: 'center', justifyContent: 'center' },
  iconWrap:    { alignItems: 'center', marginTop: 24, marginBottom: 24 },
  iconBox:     { width: 64, height: 64, backgroundColor: '#4F46E5', borderRadius: 20, alignItems: 'center', justifyContent: 'center', marginBottom: 16 },
  title:       { fontSize: 24, fontWeight: '700', color: '#111827' },
  sub:         { fontSize: 14, color: '#6B7280', marginTop: 4, textAlign: 'center' },
  label:       { fontSize: 14, fontWeight: '500', color: '#374151', marginBottom: 6, marginTop: 16 },
  input:       { backgroundColor: '#fff', borderWidth: 1.5, borderColor: '#E5E7EB', borderRadius: 14, paddingHorizontal: 16, paddingVertical: 13, fontSize: 24, letterSpacing: 12, textAlign: 'center', color: '#111827' },
  btn:         { backgroundColor: '#4F46E5', borderRadius: 14, paddingVertical: 15, alignItems: 'center', marginTop: 24 },
  btnDisabled: { opacity: 0.7 },
  btnText:     { color: '#fff', fontSize: 16, fontWeight: '700' },
  link:        { alignItems: 'center', padding: 16 },
  linkText:    { fontSize: 14, color: '#6B7280' },
})
