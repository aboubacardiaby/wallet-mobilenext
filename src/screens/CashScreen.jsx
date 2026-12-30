import { useState, useEffect } from 'react'
import {
  View, Text, TextInput, TouchableOpacity,
  StyleSheet, ScrollView, KeyboardAvoidingView, Platform,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useNavigation, useRoute } from '@react-navigation/native'
import Toast from 'react-native-toast-message'
import { ArrowLeft, ArrowDownToLine, Banknote } from 'lucide-react-native'
import api from '../api/client'
import { useAuth } from '../context/AuthContext'
import Spinner from '../components/Spinner'

export default function CashScreen() {
  const navigation = useNavigation()
  const route = useRoute()
  const insets = useSafeAreaInsets()
  const { user } = useAuth()
  const isCashIn = route.params?.type === 'in'

  const [agentId, setAgentId] = useState('')
  const [amount, setAmount] = useState('')
  const [pin, setPin] = useState('')
  const [loading, setLoading] = useState(false)
  const [waiting, setWaiting] = useState(null) // cash out waiting for the agent
  const [isAgent, setIsAgent] = useState(false)

  useEffect(() => {
    if (isCashIn) return
    api.get('cash/agent').then(({ data }) => setIsAgent(data.is_agent)).catch(() => {})
  }, [isCashIn])

  // The agent confirms on their own phone, so ask the server until it is done.
  useEffect(() => {
    if (!waiting) return
    const timer = setInterval(async () => {
      try {
        const { data } = await api.get(`wallet/transaction/${waiting.transaction_id}`)
        if (data.transaction.status === 'completed') {
          Toast.show({ type: 'success', text1: 'Cash withdrawn!' })
          navigation.navigate('Main')
        } else if (data.transaction.status === 'failed') {
          setWaiting(null)
          Toast.show({ type: 'error', text1: 'This code no longer works', text2: 'Please start again.' })
        }
      } catch { /* try again on the next tick */ }
    }, 3000)
    return () => clearInterval(timer)
  }, [waiting, navigation])

  const cancel = async () => {
    setLoading(true)
    try {
      await api.post('cash/out/cancel', { transaction_ref: waiting.transaction_ref })
      setWaiting(null)
    } catch (err) {
      Toast.show({ type: 'error', text1: err.response?.data?.detail || 'Could not cancel' })
    } finally { setLoading(false) }
  }

  const submit = async () => {
    if (!agentId) return Toast.show({ type: 'error', text1: 'Enter Agent ID' })
    if (!amount) return Toast.show({ type: 'error', text1: 'Enter an amount' })
    if (!isCashIn && pin.length < 4) return Toast.show({ type: 'error', text1: 'Enter your 4-digit PIN' })
    setLoading(true)
    try {
      const endpoint = isCashIn ? '/cash/in' : '/cash/out'
      const { data } = await api.post(endpoint, { agent_id: agentId, amount: parseFloat(amount), ...(isCashIn ? {} : { pin }) })
      if (isCashIn) {
        Toast.show({ type: 'success', text1: 'Cash added to wallet!' })
        navigation.navigate('Main')
      } else {
        setPin('')
        setWaiting(data)
      }
    } catch (err) {
      setPin('')
      Toast.show({ type: 'error', text1: err.response?.data?.detail || 'Operation failed' })
    } finally { setLoading(false) }
  }

  const iconColor = isCashIn ? '#16A34A' : '#EA580C'
  const iconBg = isCashIn ? '#F0FDF4' : '#FFF7ED'
  const btnColor = isCashIn ? '#16A34A' : '#EA580C'

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView style={s.container} keyboardShouldPersistTaps="handled">
        <View style={[s.header, { paddingTop: insets.top + 8 }]}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={s.backBtn}>
            <ArrowLeft size={20} color="#374151" />
          </TouchableOpacity>
          <Text style={s.title}>{isCashIn ? 'Cash In' : 'Cash Out'}</Text>
          <View style={{ width: 36 }} />
        </View>

        <View style={s.content}>
          <View style={[s.iconBox, { backgroundColor: iconBg }]}>
            {isCashIn
              ? <ArrowDownToLine size={26} color={iconColor} />
              : <Banknote size={26} color={iconColor} />
            }
          </View>

          {waiting ? (
            <View>
              <Text style={s.label}>Show this code to {waiting.agent_name}</Text>
              <Text style={s.code}>{waiting.code}</Text>
              <Text style={s.codeHint}>
                {Number(waiting.amount).toLocaleString()} {waiting.currency}. Works until {new Date(waiting.expires_at).toLocaleTimeString('en', { hour: '2-digit', minute: '2-digit' })}.
                {' '}The money leaves your wallet when the agent enters the code. Give the code only when you are with the agent.
              </Text>
              <TouchableOpacity style={[s.btn, { backgroundColor: '#6B7280' }, loading && s.btnDisabled]} onPress={cancel} disabled={loading}>
                {loading ? <Spinner size="sm" color="#fff" /> : <Text style={s.btnText}>Cancel</Text>}
              </TouchableOpacity>
            </View>
          ) : (<>
          <Text style={s.label}>Agent ID</Text>
          <TextInput
            style={[s.input, { fontFamily: 'monospace', fontSize: 13 }]}
            placeholder="Agent UUID"
            placeholderTextColor="#9CA3AF"
            value={agentId}
            onChangeText={setAgentId}
            autoCapitalize="none"
          />

          <Text style={[s.label, { marginTop: 16 }]}>Amount{user?.home_currency ? ` (${user.home_currency})` : ''}</Text>
          <TextInput
            style={s.input}
            placeholder="50 000"
            placeholderTextColor="#9CA3AF"
            keyboardType="decimal-pad"
            value={amount}
            onChangeText={setAmount}
          />

          {!isCashIn && (
            <>
              <Text style={[s.label, { marginTop: 16 }]}>PIN</Text>
              <TextInput
                style={s.input}
                placeholder="••••"
                placeholderTextColor="#9CA3AF"
                secureTextEntry
                keyboardType="number-pad"
                maxLength={4}
                value={pin}
                onChangeText={v => setPin(v.replace(/\D/g, ''))}
              />
            </>
          )}

          <TouchableOpacity style={[s.btn, { backgroundColor: btnColor }, loading && s.btnDisabled]} onPress={submit} disabled={loading}>
            {loading
              ? <Spinner size="sm" color="#fff" />
              : <Text style={s.btnText}>{isCashIn ? 'Deposit Cash' : 'Withdraw Cash'}</Text>
            }
          </TouchableOpacity>
          </>)}

          {isAgent && !waiting && (
            <TouchableOpacity style={s.link} onPress={() => navigation.navigate('AgentCashOut')}>
              <Text style={s.linkText}>I am the agent: enter a customer's code</Text>
            </TouchableOpacity>
          )}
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
  iconBox:   { width: 56, height: 56, borderRadius: 20, alignItems: 'center', justifyContent: 'center', marginBottom: 24 },
  label:     { fontSize: 14, fontWeight: '500', color: '#374151', marginBottom: 6 },
  input:     { backgroundColor: '#fff', borderWidth: 1.5, borderColor: '#E5E7EB', borderRadius: 14, paddingHorizontal: 16, paddingVertical: 13, fontSize: 15, color: '#111827' },
  btn:       { borderRadius: 14, paddingVertical: 15, alignItems: 'center', marginTop: 24 },
  btnDisabled:{ opacity: 0.7 },
  code:      { fontSize: 40, fontWeight: '800', letterSpacing: 8, color: '#EA580C', textAlign: 'center', marginVertical: 12 },
  codeHint:  { fontSize: 13, color: '#6B7280', lineHeight: 20 },
  link:      { marginTop: 20, alignItems: 'center' },
  linkText:  { fontSize: 14, fontWeight: '600', color: '#4F46E5' },
  btnText:   { color: '#fff', fontSize: 16, fontWeight: '700' },
})
