import { useState } from 'react'
import {
  View, Text, TextInput, TouchableOpacity,
  StyleSheet, ScrollView, KeyboardAvoidingView, Platform, Alert,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useNavigation } from '@react-navigation/native'
import Toast from 'react-native-toast-message'
import { ArrowLeft } from 'lucide-react-native'
import api from '../api/client'
import Spinner from '../components/Spinner'

// For agents: enter the customer's code, then hand over the cash.
export default function AgentCashOutScreen() {
  const navigation = useNavigation()
  const insets = useSafeAreaInsets()
  const [phone, setPhone] = useState('')
  const [code, setCode] = useState('')
  const [loading, setLoading] = useState(false)

  const submit = async () => {
    if (!phone.trim()) return Toast.show({ type: 'error', text1: "Enter the customer's phone number" })
    if (code.length !== 6) return Toast.show({ type: 'error', text1: 'Enter the 6-digit code' })
    setLoading(true)
    try {
      const { data } = await api.post('cash/out/confirm', { customer_phone: phone, code })
      setPhone('')
      Alert.alert('Confirmed', `Give the customer ${Number(data.amount).toLocaleString()} ${data.currency} in cash.`)
    } catch (err) {
      const detail = err.response?.data?.detail
      Alert.alert('Do not give cash', typeof detail === 'string' ? detail : 'Not confirmed. Check your connection and the customer\'s history before trying again.')
    } finally {
      setCode('')
      setLoading(false)
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView style={s.container} keyboardShouldPersistTaps="handled">
        <View style={[s.header, { paddingTop: insets.top + 8 }]}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={s.backBtn}>
            <ArrowLeft size={20} color="#374151" />
          </TouchableOpacity>
          <Text style={s.title}>Confirm Cash Out</Text>
          <View style={{ width: 36 }} />
        </View>

        <View style={s.content}>
          <Text style={s.label}>Customer phone</Text>
          <TextInput
            style={s.input}
            placeholder="+220 700 00 00"
            placeholderTextColor="#9CA3AF"
            keyboardType="phone-pad"
            value={phone}
            onChangeText={setPhone}
          />

          <Text style={[s.label, { marginTop: 16 }]}>Customer's code</Text>
          <TextInput
            style={s.input}
            placeholder="6-digit code"
            placeholderTextColor="#9CA3AF"
            keyboardType="number-pad"
            maxLength={6}
            value={code}
            onChangeText={v => setCode(v.replace(/\D/g, ''))}
          />

          <TouchableOpacity style={[s.btn, { backgroundColor: '#EA580C' }, loading && s.btnDisabled]} onPress={submit} disabled={loading}>
            {loading ? <Spinner size="sm" color="#fff" /> : <Text style={s.btnText}>Confirm</Text>}
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  )
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F9FAFB' },
  header:    { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingBottom: 12 },
  backBtn:   { width: 36, height: 36, borderRadius: 12, backgroundColor: '#F3F4F6', alignItems: 'center', justifyContent: 'center' },
  title:     { fontSize: 18, fontWeight: '700', color: '#111827' },
  content:   { paddingHorizontal: 20, paddingBottom: 40 },
  label:     { fontSize: 14, fontWeight: '500', color: '#374151', marginBottom: 6 },
  input:     { backgroundColor: '#fff', borderWidth: 1.5, borderColor: '#E5E7EB', borderRadius: 14, paddingHorizontal: 16, paddingVertical: 13, fontSize: 15, color: '#111827' },
  btn:       { borderRadius: 14, paddingVertical: 15, alignItems: 'center', marginTop: 24 },
  btnDisabled:{ opacity: 0.7 },
  btnText:   { color: '#fff', fontSize: 16, fontWeight: '700' },
})
