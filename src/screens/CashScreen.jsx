import { useCallback, useEffect, useRef, useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { useNavigation, useRoute } from '@react-navigation/native'
import Toast from 'react-native-toast-message'
import { ShieldCheck } from 'lucide-react-native'
import api from '../api/client'
import PinDialog from '../components/PinDialog'
import AmountPage from '../components/AmountPage'
import { PadLink } from '../components/PadPage'
import useStepBack from '../hooks/useStepBack'
import { AmountTop, Button, Card, Field, Page, Row, ui } from '../components/ui'
import useHomeCurrency from '../hooks/useHomeCurrency'
import useWalletBalance from '../hooks/useWalletBalance'
import { isInFlight } from '../utils/topUpFlow'
import { colors } from '../theme/colors'

const newKey = () => `cashin-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`
const errorText = (err, fallback) => {
  const detail = err.response?.data?.error?.message || err.response?.data?.detail
  return typeof detail === 'string' ? detail : fallback
}

// The customer gets a code. The agent enters it on their own phone, and only then does the money move.
export default function CashScreen() {
  const navigation = useNavigation()
  const route = useRoute()
  const homeCurrency = useHomeCurrency()
  const { wallet } = useWalletBalance()
  const currency = wallet?.currency || homeCurrency
  const isCashIn = route.params?.type === 'in'

  // First the amount, then the rest.
  const [step, setStep] = useState('amount')
  const backToAmount = useCallback(() => setStep('amount'), [])
  const [agentId, setAgentId] = useState('')
  const [amount, setAmount] = useState('')
  const [askPin, setAskPin] = useState(false)
  const [pinError, setPinError] = useState('')
  const closePin = useCallback(() => setAskPin(false), [])
  const [loading, setLoading] = useState(false)
  const [waiting, setWaiting] = useState(null) // cash in or out, waiting for the agent
  // The same try keeps its key, so a lost answer never starts a second cash in.
  const attempt = useRef({ amount: null, key: null })
  const [isAgent, setIsAgent] = useState(false)
  useStepBack(step === 'details' && !waiting, backToAmount)

  useEffect(() => {
    api.get('cash/agent').then(({ data }) => setIsAgent(data.is_agent)).catch(() => {})
  }, [])

  // The agent confirms on their own phone, so ask the server until it is done.
  useEffect(() => {
    if (!waiting) return
    const timer = setInterval(async () => {
      try {
        let done, ended
        if (isCashIn) {
          const { data } = await api.get(`wallets/${waiting.wallet_id}/top-ups/${waiting.id}`)
          done = data.top_up.status === 'Completed'
          ended = !done && (!isInFlight(data.top_up.status) || new Date(waiting.expires_at) <= new Date())
        } else {
          const { data } = await api.get(`wallet/transaction/${waiting.transaction_id}`)
          done = data.transaction.status === 'completed'
          ended = data.transaction.status === 'failed'
        }
        if (done) {
          Toast.show({ type: 'success', text1: isCashIn ? 'Cash added to your wallet' : 'Cash withdrawn!' })
          navigation.navigate('Main')
        } else if (ended) {
          setWaiting(null)
          Toast.show({ type: 'error', text1: 'This code no longer works', text2: 'Please start again.' })
        }
      } catch { /* try again on the next tick */ }
    }, 3000)
    return () => clearInterval(timer)
  }, [waiting, navigation, isCashIn])

  const cancel = async () => {
    setLoading(true)
    try {
      if (isCashIn) await api.post(`wallets/${waiting.wallet_id}/top-ups/${waiting.id}/cancel`)
      else await api.post('cash/out/cancel', { transaction_ref: waiting.transaction_ref })
      setWaiting(null)
    } catch (err) {
      Toast.show({ type: 'error', text1: errorText(err, 'Could not cancel') })
    } finally { setLoading(false) }
  }

  const startCashIn = async () => {
    if (!wallet?.wallet_id) return Toast.show({ type: 'error', text1: 'Your wallet is still loading. Try again in a moment.' })
    setLoading(true)
    try {
      const value = Number(amount).toFixed(2)
      if (attempt.current.amount !== value) attempt.current = { amount: value, key: newKey() }
      const { data } = await api.post(
        `wallets/${wallet.wallet_id}/top-ups`,
        { amount: value, currency, funding_method: 'agent_cash' },
        { headers: { 'Idempotency-Key': attempt.current.key } },
      )
      attempt.current = { amount: null, key: null }
      const topUp = data.top_up
      if (!topUp.next_action?.confirmation_code) {
        // The first answer was lost and a code is only shown once, so end that try.
        api.post(`wallets/${topUp.wallet_id}/top-ups/${topUp.id}/cancel`).catch(() => {})
        return Toast.show({ type: 'error', text1: 'Please tap "Get a code" again' })
      }
      setWaiting({
        id: topUp.id, wallet_id: topUp.wallet_id, code: topUp.next_action.confirmation_code,
        expires_at: topUp.next_action.expires_at, amount: topUp.gross_amount, fee: topUp.fee_amount,
        added: topUp.net_amount, currency: topUp.currency, agent_name: 'the agent',
      })
    } catch (err) {
      Toast.show({ type: 'error', text1: errorText(err, 'Could not get a code. Check your internet and try again.') })
    } finally { setLoading(false) }
  }

  const askForPin = () => {
    if (!agentId.trim()) return Toast.show({ type: 'error', text1: 'Enter Agent ID' })
    setPinError('')
    setAskPin(true)
  }

  const submit = async (pin) => {
    setPinError('')
    setLoading(true)
    try {
      const { data } = await api.post('/cash/out', { agent_id: agentId.trim(), amount: parseFloat(amount), pin })
      setAskPin(false)
      setWaiting(data)
    } catch (err) {
      setPinError(errorText(err, 'Check your internet, then try again.'))
    } finally { setLoading(false) }
  }

  const title = isCashIn ? 'Cash In' : 'Cash Out'
  if (step === 'amount' && !waiting) {
    return (
      <AmountPage
        title={title}
        amount={amount}
        onChange={setAmount}
        currency={currency}
        hint={isCashIn ? 'Give this amount to an agent' : 'Collect this amount from an agent'}
        button={isCashIn ? 'Get a code' : 'Continue'}
        busy={loading}
        onNext={isCashIn ? startCashIn : () => setStep('details')}
        onBack={() => navigation.goBack()}
        extra={isAgent ? <PadLink title="I am the agent" onPress={() => navigation.navigate('AgentCash', { type: isCashIn ? 'in' : 'out' })} /> : null}
      />
    )
  }

  return (
    <View style={ui.flex}>
      <Page
        title={title}
        onBack={waiting ? undefined : backToAmount}
        hero={waiting ? null : <AmountTop text={`${Number(amount).toLocaleString()} ${currency}`} onPress={backToAmount} />}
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
            {isCashIn && Number(waiting.fee) > 0 && (
              <Card style={s.fees}>
                <Row first label="You give" value={`${Number(waiting.amount).toLocaleString()} ${waiting.currency}`} />
                <Row label="Fee" value={`${Number(waiting.fee).toLocaleString()} ${waiting.currency}`} />
                <Row label="Added to your wallet" value={`${Number(waiting.added).toLocaleString()} ${waiting.currency}`} strong />
              </Card>
            )}
            <View style={s.note}>
              <ShieldCheck size={18} color={colors.textSoft} />
              <Text style={[ui.hint, ui.flex]}>
                {isCashIn
                  ? 'Give the agent the cash and this code. The money is in your wallet as soon as the agent enters the code.'
                  : 'The money leaves your wallet when the agent enters the code. Give the code only when you are with the agent.'}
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
            <Button title="Get a code" onPress={askForPin} />
          </>
        )}
      </Page>
      <PinDialog
        visible={askPin}
        sub={`To cash out ${Number(amount).toLocaleString()} ${currency}`}
        error={pinError}
        busy={loading}
        onConfirm={submit}
        onClose={closePin}
      />
    </View>
  )
}

const s = StyleSheet.create({
  codeCard:   { alignItems: 'center', paddingVertical: 24 },
  code:       { fontSize: 44, lineHeight: 60, fontWeight: '700', letterSpacing: 8, color: colors.primary, fontVariant: ['tabular-nums'], marginVertical: 4 },
  codeAmount: { fontSize: 18, fontWeight: '700', color: colors.text, marginBottom: 4 },
  fees:       { marginTop: 12 },
  note:       { flexDirection: 'row', gap: 10, marginTop: 16, marginBottom: 24 },
})
