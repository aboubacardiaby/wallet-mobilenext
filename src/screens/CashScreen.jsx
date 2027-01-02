import { useCallback, useEffect, useRef, useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { useNavigation, useRoute } from '@react-navigation/native'
import Toast from 'react-native-toast-message'
import QRCode from 'react-native-qrcode-svg'
import { CheckCircle2, ShieldCheck } from 'lucide-react-native'
import api from '../api/client'
import PinDialog from '../components/PinDialog'
import Spinner from '../components/Spinner'
import AmountPage from '../components/AmountPage'
import { PadLink } from '../components/PadPage'
import useStepBack from '../hooks/useStepBack'
import { AmountTop, Button, Card, Field, Page, Row, ui } from '../components/ui'
import useHomeCurrency from '../hooks/useHomeCurrency'
import useRemembered from '../hooks/useRemembered'
import useWalletBalance from '../hooks/useWalletBalance'
import { cashInQr } from '../utils/cashCode'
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
  const { wallet, loading: walletLoading } = useWalletBalance()
  const currency = wallet?.currency || homeCurrency
  const isCashIn = route.params?.type === 'in'
  // Top up already asked for the amount, so Cash In goes straight to the code.
  const given = isCashIn ? route.params?.amount : null

  // First the amount, then the rest.
  const [step, setStep] = useState(given ? 'code' : 'amount')
  const backToAmount = useCallback(() => setStep('amount'), [])
  const [agentId, setAgentId] = useState('')
  const [amount, setAmount] = useState(given || '')
  const [askPin, setAskPin] = useState(false)
  const [pinError, setPinError] = useState('')
  const closePin = useCallback(() => setAskPin(false), [])
  const [loading, setLoading] = useState(false)
  const [waiting, setWaiting] = useState(null) // cash in or out, waiting for the agent
  // The same try keeps its key, so a lost answer never starts a second cash in.
  const attempt = useRef({ amount: null, key: null })
  const [added, setAdded] = useState(null) // the finished cash in
  const [agent, setAgent] = useRemembered('agent', null)
  useStepBack(step === 'details' && !waiting, backToAmount)

  useEffect(() => {
    api.get('cash/agent').then(({ data }) => setAgent(data)).catch(() => {})
  }, [setAgent])

  // The agent confirms on their own phone, so ask the server until it is done.
  useEffect(() => {
    if (!waiting) return
    const timer = setInterval(async () => {
      try {
        let done, ended
        if (isCashIn) {
          const { data } = await api.get(`wallets/${waiting.wallet_id}/top-ups/${waiting.id}`)
          done = data.top_up.status === 'Completed'
          if (done) { setWaiting(null); return setAdded(data.top_up) }
          ended = !done && (!isInFlight(data.top_up.status) || new Date(waiting.expires_at) <= new Date())
        } else {
          const { data } = await api.get(`wallet/transaction/${waiting.transaction_id}`)
          done = data.transaction.status === 'completed'
          ended = data.transaction.status === 'failed'
        }
        if (done) {
          Toast.show({ type: 'success', text1: 'Cash withdrawn!' })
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
      if (given) navigation.goBack()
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

  // Once, as soon as the wallet is known. After a problem the button asks again.
  const started = useRef(false)
  useEffect(() => {
    if (!given || started.current || !wallet?.wallet_id) return
    started.current = true
    startCashIn()
  })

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
  if (added) return <Added topUp={added} onDone={() => navigation.navigate('Main')} />
  if (given && !waiting) {
    return (
      <Page title={title} hero={<AmountTop text={`${Number(amount).toLocaleString()} ${currency}`} onPress={loading ? undefined : () => navigation.goBack()} />}>
        {loading || (walletLoading && !wallet)
          ? <View style={s.making}><Spinner color={colors.primary} /><Text style={ui.body}>Making your code…</Text></View>
          : <Button title="Get a new code" onPress={startCashIn} />}
      </Page>
    )
  }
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
        extra={agent?.is_agent ? <PadLink title="I am the agent" onPress={() => navigation.navigate('AgentCash', { type: isCashIn ? 'in' : 'out' })} /> : null}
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
              {isCashIn && <View style={s.qr}><QRCode value={cashInQr(waiting.code)} size={176} color={colors.deep} backgroundColor={colors.card} /></View>}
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
                  ? 'Give the agent the cash. They scan this code or type the 6 digits, and the money is in your wallet.'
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

// The last page of Cash In: the agent took the cash and the money is there.
function Added({ topUp, onDone }) {
  const sum = value => `${Number(value).toLocaleString()} ${topUp.currency}`
  return (
    <Page title="Cash In" onBack={onDone}>
      <View style={s.added} accessibilityLiveRegion="polite">
        <CheckCircle2 size={56} color={colors.good} strokeWidth={1.75} />
        <Text style={s.addedSum} numberOfLines={1} adjustsFontSizeToFit>{sum(topUp.net_amount)}</Text>
        <Text style={ui.body}>is now in your wallet</Text>
      </View>
      <Card>
        <Row first label="You gave" value={sum(topUp.gross_amount)} />
        <Row label="Fee" value={sum(topUp.fee_amount)} />
      </Card>
      <Button title="Done" onPress={onDone} style={s.done} />
    </Page>
  )
}

const s = StyleSheet.create({
  making:     { alignItems: 'center', gap: 12, paddingVertical: 40 },
  qr:         { marginTop: 16, marginBottom: 12, padding: 14, borderRadius: 18, backgroundColor: colors.card },
  added:      { alignItems: 'center', gap: 4, paddingTop: 20, paddingBottom: 20 },
  addedSum:   { marginTop: 8, fontSize: 36, fontWeight: '700', color: colors.text, fontVariant: ['tabular-nums'] },
  done:       { marginTop: 24 },
  codeCard:   { alignItems: 'center', paddingVertical: 8 },
  code:       { fontSize: 44, lineHeight: 60, fontWeight: '700', letterSpacing: 8, color: colors.primary, fontVariant: ['tabular-nums'], marginVertical: 4 },
  codeAmount: { fontSize: 18, fontWeight: '700', color: colors.text, marginBottom: 4 },
  fees:       { marginTop: 12 },
  note:       { flexDirection: 'row', gap: 10, marginTop: 16, marginBottom: 24 },
})
