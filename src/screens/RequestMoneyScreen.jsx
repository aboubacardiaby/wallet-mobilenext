import { useCallback, useState } from 'react'
import {
  View, Text, TextInput, TouchableOpacity,
  StyleSheet, ScrollView, KeyboardAvoidingView, Platform,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useFocusEffect, useNavigation } from '@react-navigation/native'
import Toast from 'react-native-toast-message'
import { ArrowLeft } from 'lucide-react-native'
import api from '../api/client'
import { confirmAction, parseAmount } from '../utils/payments'
import { fullNumber } from '../utils/numbers'
import Spinner from '../components/Spinner'

export default function RequestMoneyScreen() {
  const navigation = useNavigation()
  const insets = useSafeAreaInsets()
  const [fromPhone, setFromPhone] = useState('')
  const [amount, setAmount] = useState('')
  const [description, setDescription] = useState('')
  const [loading, setLoading] = useState(false)
  const [currency, setCurrency] = useState('')
  const [requests, setRequests] = useState([])

  const load = useCallback(() => {
    api.get('/transfer/pending').then(({ data }) => setRequests(data.pending_requests)).catch(() => {})
  }, [])

  useFocusEffect(useCallback(() => {
    load()
    api.get('/wallet/balance').then(({ data }) => setCurrency(data.currency)).catch(() => {})
  }, [load]))

  const submit = async () => {
    const phone = fullNumber(fromPhone)
    if (!phone) return Toast.show({ type: 'error', text1: 'Enter the full number with its country code, like +221' })
    if (!parseAmount(amount)) return Toast.show({ type: 'error', text1: 'Enter a valid amount' })
    setLoading(true)
    try {
      await api.post('/transfer/request', { from_phone: phone, amount: parseAmount(amount), description })
      Toast.show({ type: 'success', text1: 'Request sent!' })
      setFromPhone(''); setAmount(''); setDescription('')
      load()
    } catch (err) {
      Toast.show({ type: 'error', text1: err.response?.data?.detail || 'Request failed' })
    } finally { setLoading(false) }
  }

  const close = (item) => {
    const action = item.to_pay ? 'Decline' : 'Cancel request'
    confirmAction(action, `${money(item)} · ${item.other_name || item.other_phone}`, action, async () => {
      try {
        await api.post(`/transfer/request/${item.id}/close`, {})
        setRequests(list => list.filter(r => r.id !== item.id))
      } catch (err) {
        Toast.show({ type: 'error', text1: err.response?.data?.detail || 'Could not update the request' })
      }
    })
  }

  const money = item => `${Number(item.amount).toLocaleString()} ${item.currency}`
  const toPay = requests.filter(r => r.to_pay)
  const sent = requests.filter(r => !r.to_pay)

  const card = item => (
    <View key={item.id} style={s.card}>
      <Text style={s.amount}>{money(item)}</Text>
      <Text style={s.small}>{item.to_pay ? 'For' : 'From'} {[item.other_name, item.other_phone].filter(Boolean).join(' · ')}</Text>
      {!!item.description && <Text style={s.small}>{item.description}</Text>}
      <View style={s.actions}>
        {item.to_pay && (
          <TouchableOpacity style={s.pay} onPress={() => navigation.navigate('SendMoney', { to_phone: item.other_phone, request: item })}>
            <Text style={s.payText}>Pay</Text>
          </TouchableOpacity>
        )}
        <TouchableOpacity style={s.close} onPress={() => close(item)}>
          <Text style={s.closeText}>{item.to_pay ? 'Decline' : 'Cancel'}</Text>
        </TouchableOpacity>
      </View>
    </View>
  )

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView style={s.container} keyboardShouldPersistTaps="handled">
        <View style={[s.header, { paddingTop: insets.top + 8 }]}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={s.backBtn} accessibilityLabel="Back">
            <ArrowLeft size={20} color="#374151" />
          </TouchableOpacity>
          <Text style={s.title}>Request Money</Text>
          <View style={{ width: 36 }} />
        </View>

        <View style={s.content}>
          {toPay.length > 0 && <Text style={s.section}>Waiting for your answer</Text>}
          {toPay.map(card)}

          {toPay.length > 0 && <Text style={s.section}>New request</Text>}
          <Text style={s.label}>Request From</Text>
          <TextInput style={s.input} placeholder="+221 77 000 00 00" placeholderTextColor="#9CA3AF" keyboardType="phone-pad" value={fromPhone} onChangeText={setFromPhone} />

          <Text style={[s.label, { marginTop: 16 }]}>Amount{currency ? ` (${currency})` : ''}</Text>
          <TextInput style={s.input} placeholder="10 000" placeholderTextColor="#9CA3AF" keyboardType="decimal-pad" value={amount} onChangeText={setAmount} />

          <Text style={[s.label, { marginTop: 16 }]}>Reason (optional)</Text>
          <TextInput style={s.input} placeholder="Rent, groceries…" placeholderTextColor="#9CA3AF" value={description} onChangeText={setDescription} />

          <TouchableOpacity style={[s.btn, loading && s.btnDisabled]} onPress={submit} disabled={loading}>
            {loading ? <Spinner size="sm" color="#fff" /> : <Text style={s.btnText}>Request Money</Text>}
          </TouchableOpacity>

          {sent.length > 0 && <Text style={s.section}>Sent, not answered yet</Text>}
          {sent.map(card)}
          <Text style={[s.small, { marginTop: 16 }]}>A request ends after 24 hours.</Text>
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
  section:   { fontSize: 15, fontWeight: '700', color: '#111827', marginTop: 20, marginBottom: 10 },
  label:     { fontSize: 14, fontWeight: '500', color: '#374151', marginBottom: 6 },
  input:     { backgroundColor: '#fff', borderWidth: 1.5, borderColor: '#E5E7EB', borderRadius: 14, paddingHorizontal: 16, paddingVertical: 13, fontSize: 15, color: '#111827' },
  btn:       { backgroundColor: '#7C3AED', borderRadius: 14, paddingVertical: 15, alignItems: 'center', marginTop: 24 },
  btnDisabled:{ opacity: 0.7 },
  btnText:   { color: '#fff', fontSize: 16, fontWeight: '700' },
  card:      { backgroundColor: '#fff', borderRadius: 16, padding: 16, marginBottom: 8, gap: 4 },
  amount:    { fontSize: 18, fontWeight: '700', color: '#111827' },
  small:     { fontSize: 13, color: '#6B7280' },
  actions:   { flexDirection: 'row', gap: 8, marginTop: 8 },
  pay:       { flex: 1, backgroundColor: '#4F46E5', borderRadius: 12, paddingVertical: 12, alignItems: 'center' },
  payText:   { color: '#fff', fontSize: 14, fontWeight: '700' },
  close:     { flex: 1, backgroundColor: '#F3F4F6', borderRadius: 12, paddingVertical: 12, alignItems: 'center' },
  closeText: { color: '#374151', fontSize: 14, fontWeight: '600' },
})
