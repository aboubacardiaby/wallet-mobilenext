import { useCallback, useEffect, useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { useNavigation, useRoute } from '@react-navigation/native'
import { CheckCircle2, Landmark, XCircle } from 'lucide-react-native'
import api from '../api/client'
import ErrorState from '../components/ErrorState'
import Spinner from '../components/Spinner'
import { Button, Card, Field, MenuRow, Page, Row, ui } from '../components/ui'
import useBankPayments from '../hooks/useBankPayments'
import useStepBack from '../hooks/useStepBack'
import { colors } from '../theme/colors'

const CODE_LENGTH = 6
const money = (value, currency) => `${Number(value).toLocaleString(undefined, { maximumFractionDigits: 2 })} ${currency}`
const digits = (text, most) => text.replace(/\D/g, '').slice(0, most)

// Top up straight from the customer's bank account: the bank, the account number, then the code the
// bank sends. The server says when the money is there; this page never decides that itself.
export default function BankPayScreen() {
  const navigation = useNavigation()
  const { amount, currency } = useRoute().params
  const { banks, notice, failed, refresh } = useBankPayments()
  const [bank, setBank] = useState(null)
  const [account, setAccount] = useState('')
  const [payment, setPayment] = useState(null)
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => { refresh() }, [refresh])

  const status = payment?.status
  const ended = status === 'Completed' || status === 'Failed'
  const toAccount = useCallback(() => { setPayment(null); setCode(''); setError('') }, [])
  const toBanks = useCallback(() => { setBank(null); setError('') }, [])

  const send = async (path, body, lost) => {
    setError('')
    setBusy(true)
    try {
      const { data } = await api.post(path, body)
      setPayment(data.payment)
    } catch (err) {
      const detail = err.response?.data?.detail
      setError(typeof detail === 'string' ? detail : lost)
      setCode('')
    } finally {
      setBusy(false)
    }
  }
  const start = () => send('bank-payments', { amount: Number(amount).toFixed(2), bank_id: bank.id, account_number: account }, 'Could not reach your bank. Check your internet and try again.')
  const approve = () => send(`bank-payments/${payment.id}/approve`, { code }, 'No answer yet. Check your internet, then try again. You pay only once.')
  const cancel = () => {
    api.post(`bank-payments/${payment.id}/cancel`).catch(() => {}) // without the code it ends by itself
    toAccount()
  }

  const back = busy ? null : payment ? (ended ? null : cancel) : bank ? toBanks : () => navigation.goBack()
  useStepBack(!!bank && !ended && !busy, back || toBanks)

  const body = () => {
    if (ended) {
      const good = status === 'Completed'
      const Icon = good ? CheckCircle2 : XCircle
      return (
        <>
          <View style={s.state}>
            <Icon size={22} color={good ? colors.good : colors.bad} />
            <Text style={s.stateText}>{good ? 'Added to your wallet' : 'Not paid'}</Text>
          </View>
          <Text style={ui.body}>{good ? `${money(payment.added, currency)} is in your wallet.` : `${payment.reason} Nothing was taken from your bank.`}</Text>
          <View style={s.buttons}>
            {good
              ? <Button title="Done" onPress={() => navigation.navigate('Main')} />
              : <Button title="Try again" onPress={toAccount} />}
          </View>
        </>
      )
    }

    if (payment) {
      return (
        <>
          <Text style={[ui.body, s.intro]}>{payment.bank} sent you a code. Type it to approve this payment.</Text>
          <Field
            label="Code from your bank"
            placeholder={`${CODE_LENGTH}-digit code`}
            keyboardType="number-pad"
            autoComplete="one-time-code"
            autoFocus
            value={code}
            onChangeText={text => { setCode(digits(text, CODE_LENGTH)); setError('') }}
            inputStyle={code ? ui.pin : null}
            error={error}
          />
          <Card style={s.card}>
            <Row first label="From" value={`${payment.bank} •• ${payment.account_end}`} />
            <Row label="Your bank pays" value={money(payment.amount, currency)} />
            <Row label="Fee" value={payment.fee > 0 ? money(payment.fee, currency) : 'Free'} />
            <Row label="You will receive" value={money(payment.added, currency)} strong />
          </Card>
          <Button title={`Approve ${money(payment.amount, currency)}`} onPress={approve} loading={busy} disabled={code.length !== CODE_LENGTH} />
        </>
      )
    }

    if (bank) {
      return (
        <>
          <Field
            label={`Your account number at ${bank.name}`}
            placeholder="Account number"
            keyboardType="number-pad"
            autoComplete="off"
            autoFocus
            value={account}
            onChangeText={text => { setAccount(digits(text, 20)); setError('') }}
            error={error}
            hint="Kalipeh never asks for the password or PIN of your bank."
          />
          <Button title="Continue" onPress={start} loading={busy} disabled={account.length < 6} />
        </>
      )
    }

    if (!banks) {
      return failed
        ? <ErrorState sub="Check your internet and try again." onRetry={refresh} />
        : <View style={s.wait}><Spinner /></View>
    }
    return (
      <>
        <Text style={ui.sectionTitle}>Which bank do you use?</Text>
        <Card>
          {banks.map((b, i) => <MenuRow key={b.id} first={i === 0} icon={Landmark} title={b.name} onPress={() => setBank(b)} />)}
        </Card>
      </>
    )
  }

  return (
    <Page
      title="Pay from your bank"
      back={!busy}
      onBack={back || undefined}
      hero={<Text style={[ui.amountTopText, s.amount]} numberOfLines={1} adjustsFontSizeToFit>{money(amount, currency)}</Text>}
    >
      {body()}
      {notice && !ended ? <Text style={[ui.hint, s.notice]}>{notice}</Text> : null}
    </Page>
  )
}

const s = StyleSheet.create({
  amount:    { textAlign: 'center', paddingTop: 12 },
  wait:      { paddingVertical: 32 },
  intro:     { marginBottom: 20 },
  card:      { marginBottom: 16 },
  state:     { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 4 },
  stateText: { flex: 1, fontSize: 18, fontWeight: '700', color: colors.text },
  buttons:   { marginTop: 24 },
  notice:    { marginTop: 24, textAlign: 'center' },
})
