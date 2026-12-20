import { useCallback, useState } from 'react'
import {
  View, Text, TextInput, TouchableOpacity, RefreshControl,
  StyleSheet, ScrollView, KeyboardAvoidingView, Platform,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useFocusEffect, useNavigation } from '@react-navigation/native'
import Toast from 'react-native-toast-message'
import { ArrowLeft, CheckCircle, RefreshCw } from 'lucide-react-native'
import api from '../api/client'
import Spinner from '../components/Spinner'
import { paymentError } from '../utils/payments'

const money = item => `${Number(item.amount).toLocaleString()} ${item.currency}`

// For agents. Cash-out: confirm with the customer's code, then hand over the cash.
// Deposit: take the cash, then confirm with the code. The agent's float changes by the same amount.
export default function AgentScreen() {
  const navigation = useNavigation()
  const insets = useSafeAreaInsets()
  const [agent, setAgent] = useState(null)
  const [waiting, setWaiting] = useState([])
  const [loading, setLoading] = useState(false)
  const [codes, setCodes] = useState({})       // what was typed, per request
  const [saving, setSaving] = useState(null)   // the request being confirmed
  const [done, setDone] = useState(null)       // the last one confirmed

  const [unclear, setUnclear] = useState(null) // no answer came: it may be confirmed already

  // Keep it on screen, although the list no longer has it once it is confirmed.
  const shown = unclear && !waiting.some(w => w.id === unclear.id) ? [unclear, ...waiting] : waiting

  const load = useCallback(async (quiet = false) => {
    if (!quiet) setLoading(true)
    try {
      const [me, outs, ins] = await Promise.all([
        api.get('/agents/me'), api.get('/agents/cash-outs'), api.get('/agents/cash-ins')])
      setAgent(me.data.agent)
      setWaiting([...ins.data.cash_ins.map(i => ({ ...i, isDeposit: true })), ...outs.data.cash_outs])
    } catch (err) {
      if (!quiet) Toast.show({ type: 'error', text1: paymentError(err, 'Could not load the waiting customers') })
    } finally { if (!quiet) setLoading(false) }
  }, [])

  useFocusEffect(useCallback(() => {
    load()
    const timer = setInterval(() => load(true), 10000)
    return () => clearInterval(timer)
  }, [load]))

  const confirm = async item => {
    setSaving(item.id)
    try {
      await api.post(`/agents/${item.isDeposit ? 'cash-ins' : 'cash-outs'}/${item.id}/confirm`, { code: codes[item.id] })
      setDone(item)
    } catch (err) {
      setDone(null)
      const text2 = err.response ? undefined : 'Press Confirm again. It counts only once.'
      Toast.show({ type: 'error', text1: err.response ? paymentError(err, 'Not confirmed') : 'No answer from the server', text2 })
      if (!err.response) return setUnclear(item)   // confirming again is safe
    } finally { setSaving(null) }
    setUnclear(u => (u?.id === item.id ? null : u))
    setCodes(c => ({ ...c, [item.id]: '' }))
    load(true)
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView style={s.container} keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={loading} onRefresh={() => load()} />}>
        <View style={[s.header, { paddingTop: insets.top + 8 }]}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={s.iconBtn} accessibilityLabel="Back">
            <ArrowLeft size={20} color="#374151" />
          </TouchableOpacity>
          <Text style={s.title}>Agent</Text>
          <TouchableOpacity onPress={() => load()} style={s.iconBtn} accessibilityLabel="Refresh">
            <RefreshCw size={18} color="#374151" />
          </TouchableOpacity>
        </View>

        <View style={s.content}>
          {agent && (
            <View style={s.card}>
              <Text style={s.name}>{agent.business_name}</Text>
              <Text style={s.small}>
                {agent.float ? `Your float: ${money({ amount: agent.float.balance, currency: agent.float.currency })}`
                  : 'You have no float yet, so you cannot take deposits.'}
              </Text>
              <Text style={s.small}>Agent ID, for customers to enter:</Text>
              <Text style={s.id} selectable>{agent.id}</Text>
            </View>
          )}

          {done && (
            <View style={[s.card, s.paid]}>
              <CheckCircle size={28} color="#16A34A" />
              <Text style={s.paidText}>
                {done.isDeposit
                  ? `Deposit of ${money(done)} confirmed. Keep the cash.`
                  : `Give ${money(done)} to ${done.customer_name || done.customer_phone}`}
              </Text>
              <TouchableOpacity onPress={() => setDone(null)}><Text style={s.link}>Done</Text></TouchableOpacity>
            </View>
          )}

          <Text style={s.section}>Waiting customers</Text>
          {shown.length === 0 && !loading && <Text style={s.small}>No customer is waiting.</Text>}
          {shown.map(item => {
            const ready = /^\d{6}$/.test(codes[item.id] || '')
            return (
              <View key={item.id} style={s.card}>
                <Text style={[s.kind, item.isDeposit && s.deposit]}>
                  {item.isDeposit ? 'Deposit: take this amount first' : 'Cash-out: pay after confirming'}
                </Text>
                <Text style={s.name}>{money(item)}</Text>
                <Text style={s.small}>{[item.customer_name, item.customer_phone].filter(Boolean).join(' · ')}</Text>
                {unclear?.id === item.id && <Text style={s.unclear}>No answer yet. Press Confirm again before {item.isDeposit ? 'the customer leaves' : 'you hand over cash'}.</Text>}
                <TextInput
                  style={s.input} placeholder="Customer's code" placeholderTextColor="#9CA3AF"
                  accessibilityLabel="Customer's code" keyboardType="number-pad" maxLength={6} autoComplete="off"
                  value={codes[item.id] || ''} onChangeText={v => setCodes(c => ({ ...c, [item.id]: v }))}
                />
                <TouchableOpacity style={[s.btn, (!ready || saving) && s.disabled]} disabled={!ready || !!saving} onPress={() => confirm(item)}>
                  {saving === item.id ? <Spinner size="sm" color="#fff" /> : <Text style={s.btnText}>Confirm</Text>}
                </TouchableOpacity>
              </View>
            )
          })}
          <Text style={s.small}>Cash-out: hand over the cash only after the code is confirmed here. Deposit: if the code is refused, give the cash back.</Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  )
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F9FAFB' },
  header:    { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingBottom: 12 },
  iconBtn:   { width: 36, height: 36, borderRadius: 12, backgroundColor: '#F3F4F6', alignItems: 'center', justifyContent: 'center' },
  title:     { fontSize: 18, fontWeight: '700', color: '#111827' },
  content:   { paddingHorizontal: 20, paddingBottom: 40, gap: 12 },
  section:   { fontSize: 15, fontWeight: '600', color: '#374151', marginTop: 8 },
  card:      { backgroundColor: '#fff', borderRadius: 16, padding: 16, gap: 8 },
  paid:      { backgroundColor: '#F0FDF4', alignItems: 'center' },
  paidText:  { fontSize: 18, fontWeight: '700', color: '#166534', textAlign: 'center' },
  link:      { fontSize: 15, fontWeight: '600', color: '#4F46E5', padding: 8 },
  name:      { fontSize: 18, fontWeight: '700', color: '#111827' },
  small:     { fontSize: 13, color: '#6B7280' },
  unclear:   { fontSize: 13, fontWeight: '600', color: '#B45309' },
  kind:      { fontSize: 13, fontWeight: '700', color: '#EA580C' },
  deposit:   { color: '#16A34A' },
  id:        { fontSize: 13, fontFamily: 'monospace', color: '#111827' },
  input:     { borderWidth: 1.5, borderColor: '#E5E7EB', borderRadius: 14, paddingVertical: 12, fontSize: 20, letterSpacing: 4, textAlign: 'center', color: '#111827' },
  btn:       { backgroundColor: '#EA580C', borderRadius: 14, paddingVertical: 14, alignItems: 'center' },
  btnText:   { color: '#fff', fontSize: 16, fontWeight: '700' },
  disabled:  { opacity: 0.5 },
})
