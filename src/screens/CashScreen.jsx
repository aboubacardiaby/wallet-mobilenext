import { useCallback, useEffect, useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { useNavigation, useRoute } from '@react-navigation/native'
import Toast from 'react-native-toast-message'
import { ShieldCheck } from 'lucide-react-native'
import api from '../api/client'
import { useAuth } from '../context/AuthContext'
import AmountPage from '../components/AmountPage'
import { PadLink } from '../components/PadPage'
import useStepBack from '../hooks/useStepBack'
import { AmountTop, Button, Card, Field, Page, ui } from '../components/ui'
import { colors } from '../theme/colors'

export default function CashScreen() {
  const navigation = useNavigation()
  const route = useRoute()
  const { user } = useAuth()
  const isCashIn = route.params?.type === 'in'

  // First the amount, then the rest.
  const [step, setStep] = useState('amount')
  const backToAmount = useCallback(() => setStep('amount'), [])
  const [agentId, setAgentId] = useState('')
  const [amount, setAmount] = useState('')
  const [pin, setPin] = useState('')
  const [loading, setLoading] = useState(false)
  const [waiting, setWaiting] = useState(null) // cash out waiting for the agent
  const [isAgent, setIsAgent] = useState(false)
  useStepBack(step === 'details' && !waiting, backToAmount)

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

  const title = isCashIn ? 'Cash In' : 'Cash Out'
  if (step === 'amount' && !waiting) {
    return (
      <AmountPage
        title={title}
        amount={amount}
        onChange={setAmount}
        currency={user?.home_currency}
        hint={isCashIn ? 'Give this amount to an agent' : 'Collect this amount from an agent'}
        onNext={() => setStep('details')}
        onBack={() => navigation.goBack()}
        extra={isAgent ? <PadLink title="I am the agent" onPress={() => navigation.navigate('AgentCashOut')} /> : null}
      />
    )
  }

  return (
    <Page
      title={title}
      onBack={waiting ? undefined : backToAmount}
      hero={waiting ? null : <AmountTop text={`${Number(amount).toLocaleString()} ${user?.home_currency || ''}`} onPress={backToAmount} />}
    >
      {waiting ? (
        <>
          <Card style={s.codeCard}>
            <Text style={ui.body}>Show this code to {waiting.agent_name}</Text>
            <Text style={s.code} selectable>{waiting.code}</Text>
            <Text style={s.codeAmount}>{Number(waiting.amount).toLocaleString()} {waiting.currency}</Text>
            <Text style={ui.hint}>
              Works until {new Date(waiting.expires_at).toLocaleTimeString('en', { hour: '2-digit', minute: '2-digit' })}
            </Text>
          </Card>
          <View style={s.note}>
            <ShieldCheck size={18} color={colors.textSoft} />
            <Text style={[ui.hint, ui.flex]}>
              The money leaves your wallet when the agent enters the code. Give the code only when you are with the agent.
            </Text>
          </View>
          <Button title="Cancel" kind="secondary" onPress={cancel} loading={loading} />
        </>
      ) : (
        <>
          <Field
            label="Agent ID"
            placeholder="Ask the agent for their ID"
            value={agentId}
            onChangeText={setAgentId}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="off"
          />
          {!isCashIn && (
            <Field
              label="Your PIN"
              placeholder="••••"
              secureTextEntry
              autoComplete="new-password" // or the browser fills in a saved login
              keyboardType="number-pad"
              maxLength={4}
              value={pin}
              onChangeText={v => setPin(v.replace(/\D/g, ''))}
              inputStyle={ui.pin}
            />
          )}
          <Button title={isCashIn ? 'Add cash' : 'Get a code'} onPress={submit} loading={loading} />
        </>
      )}
    </Page>
  )
}

const s = StyleSheet.create({
  codeCard:   { alignItems: 'center', paddingVertical: 24 },
  code:       { fontSize: 44, lineHeight: 60, fontWeight: '700', letterSpacing: 8, color: colors.primary, fontVariant: ['tabular-nums'], marginVertical: 4 },
  codeAmount: { fontSize: 18, fontWeight: '700', color: colors.text, marginBottom: 4 },
  note:       { flexDirection: 'row', gap: 10, marginTop: 16, marginBottom: 24 },
})
