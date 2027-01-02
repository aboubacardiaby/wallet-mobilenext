import { useCallback, useEffect, useRef, useState } from 'react'
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { useFocusEffect, useNavigation, useRoute } from '@react-navigation/native'
import * as Clipboard from 'expo-clipboard'
import { CheckCircle2, Clock, Copy, Landmark, XCircle } from 'lucide-react-native'
import Toast from 'react-native-toast-message'
import api from '../api/client'
import EmptyState from '../components/EmptyState'
import ErrorState from '../components/ErrorState'
import Spinner from '../components/Spinner'
import { Button, Card, MenuRow, Page, Row, ui } from '../components/ui'
import useBankTransfers from '../hooks/useBankTransfers'
import { colors } from '../theme/colors'

const CHECK_MS = 8000
const money = (value, currency) => `${Number(value).toLocaleString(undefined, { maximumFractionDigits: 2 })} ${currency}`
const isOpen = transfer => transfer.status === 'Pending' || transfer.status === 'Processing'
const problemOf = (err, fallback) => {
  const detail = err.response?.data?.detail
  return typeof detail === 'string' ? detail : fallback
}

const STATE = {
  Pending:    { icon: Landmark,     color: colors.primary, label: 'Waiting for your transfer' },
  Processing: { icon: Clock,        color: colors.warn,    label: 'We are checking' },
  Completed:  { icon: CheckCircle2, color: colors.good,    label: 'Added to your wallet' },
  Failed:     { icon: XCircle,      color: colors.bad,     label: 'Not received' },
  Cancelled:  { icon: XCircle,      color: colors.textSoft, label: 'Cancelled' },
}

// Top up from the customer's own bank: they send money to our account with a reference, and the
// wallet goes up when Kalipeh has seen the money. With `amount` it starts a new transfer, without it
// shows the ones that are still open.
export default function BankTransferScreen() {
  const navigation = useNavigation()
  const amount = useRoute().params?.amount
  const { accounts, transfers, failed, refresh } = useBankTransfers()
  const [openId, setOpenId] = useState(null)
  const [started, setStarted] = useState(null) // the answer to starting, until the list has it too
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const asked = useRef(false)

  // Kalipeh may confirm the money while this page is open.
  useFocusEffect(useCallback(() => {
    refresh()
    const timer = setInterval(refresh, CHECK_MS)
    return () => clearInterval(timer)
  }, [refresh]))

  const start = useCallback(async (account) => {
    setBusy(true)
    setProblem('')
    try {
      const { data } = await api.post('bank-transfers', { amount: Number(amount).toFixed(2), bank_account_id: account.id })
      setStarted(data.transfer)
      setOpenId(data.transfer.id)
      refresh()
    } catch (err) {
      setProblem(problemOf(err, 'Could not start the transfer. Check your internet and try again.'))
    } finally {
      setBusy(false)
    }
  }, [amount, refresh])

  // With one account there is nothing to choose.
  useEffect(() => {
    if (!amount || asked.current || accounts?.length !== 1) return
    asked.current = true
    start(accounts[0])
  }, [amount, accounts, start])

  const transfer = transfers?.find(t => t.id === openId) || (started?.id === openId ? started : null)
  if (transfer) {
    return <Transfer key={transfer.id} transfer={transfer} onChanged={next => { setStarted(next); return refresh() }} onBack={amount ? undefined : () => setOpenId(null)} />
  }

  const body = () => {
    if (problem) return <ErrorState title="Not started" sub={problem} onRetry={() => (accounts?.length === 1 ? start(accounts[0]) : setProblem(''))} />
    if (!accounts && failed) return <ErrorState sub="Check your internet and try again." onRetry={refresh} />
    if (!accounts || busy || (amount && accounts.length === 1)) return <View style={s.wait}><Spinner /></View>
    if (amount) {
      return (
        <>
          <Text style={ui.sectionTitle}>Which bank do you want to send to?</Text>
          <Card>
            {accounts.map((a, i) => <MenuRow key={a.id} first={i === 0} icon={Landmark} title={a.bank_name} sub={a.country} onPress={() => start(a)} />)}
          </Card>
        </>
      )
    }
    if (!transfers.length) return <EmptyState icon={Landmark} title="No open transfers" sub="Start one with Top up on Home." />
    return (
      <Card>
        {transfers.map((t, i) => (
          <MenuRow key={t.id} first={i === 0} icon={STATE[t.status].icon} title={money(t.amount, t.currency)} sub={`${t.reference} · ${STATE[t.status].label}`} onPress={() => setOpenId(t.id)} />
        ))}
      </Card>
    )
  }
  return (
    <Page
      title={amount ? 'Bank transfer' : 'Your bank transfers'}
      hero={amount ? <Text style={[ui.amountTopText, s.amount]} numberOfLines={1} adjustsFontSizeToFit>{accounts?.length ? money(amount, accounts[0].currency) : ' '}</Text> : null}
      onBack={() => navigation.goBack()}
    >
      {body()}
    </Page>
  )
}

function Transfer({ transfer, onChanged, onBack }) {
  const navigation = useNavigation()
  const [busy, setBusy] = useState(null)
  const { account, currency, status } = transfer
  const { icon: Icon, color, label } = STATE[status]
  const waiting = status === 'Pending'

  const tell = async (what) => {
    setBusy(what)
    try {
      const { data } = await api.post(`bank-transfers/${transfer.id}/${what}`)
      if (what === 'cancel') return navigation.goBack()
      await onChanged(data.transfer)
    } catch (err) {
      Toast.show({ type: 'error', text1: problemOf(err, 'Could not reach Kalipeh. Please try again.') })
      onChanged(transfer)
    }
    setBusy(null)
  }

  return (
    <Page
      title="Bank transfer"
      onBack={onBack}
      hero={<Text style={[ui.amountTopText, s.amount]} numberOfLines={1} adjustsFontSizeToFit>{money(transfer.amount, currency)}</Text>}
    >
      <View style={s.state}>
        <Icon size={22} color={color} />
        <Text style={s.stateText}>{label}</Text>
      </View>
      <Text style={ui.body}>{{
        Pending: `Send ${money(transfer.amount, currency)} from your bank to this account. Write the reference in the transfer, so we know it is yours.`,
        Processing: 'We add the money as soon as we see it on our bank account. You get a notification, so you can close this page.',
        Completed: `${money(transfer.added, currency)} is in your wallet.`,
        Failed: transfer.reason,
        Cancelled: 'Nothing was added to your wallet.',
      }[status]}</Text>

      <Card style={s.card}>
        <CopyRow first label="Reference" value={transfer.reference} strong />
        {isOpen(transfer) && (
          <>
            <CopyRow label="Account number" value={account.account_number} />
            <CopyRow label="Account name" value={account.account_name} />
            <Row label="Bank" value={account.bank_name} />
            {account.swift_code ? <CopyRow label="SWIFT code" value={account.swift_code} /> : null}
          </>
        )}
        {transfer.fee > 0 && status !== 'Failed' && status !== 'Cancelled' ? (
          <>
            <Row label="Fee" value={money(transfer.fee, currency)} />
            <Row label={status === 'Completed' ? 'Added to your wallet' : 'You will receive'} value={money(transfer.added, currency)} strong />
          </>
        ) : null}
      </Card>
      {waiting && account.note ? <Text style={[ui.body, s.note]}>{account.note}</Text> : null}

      <View style={s.buttons}>
        {waiting ? (
          <>
            <Button title="I have sent the money" onPress={() => tell('sent')} loading={busy === 'sent'} disabled={!!busy} />
            <Button title="Cancel transfer" kind="text" onPress={() => tell('cancel')} loading={busy === 'cancel'} disabled={!!busy} />
          </>
        ) : <Button title="Done" onPress={() => navigation.navigate('Main')} />}
      </View>
    </Page>
  )
}

// A value people need in their bank app: a tap copies it.
function CopyRow({ label, value, first, strong }) {
  const copy = async () => {
    await Clipboard.setStringAsync(value)
    Toast.show({ type: 'success', text1: `${label} copied` })
  }
  return (
    <TouchableOpacity style={[s.copy, !first && ui.line]} onPress={copy} activeOpacity={0.7} accessibilityRole="button" accessibilityLabel={`Copy ${label}, ${value}`}>
      <View style={ui.flex}>
        <Text style={ui.hint}>{label}</Text>
        <Text style={[s.value, strong && s.valueStrong]}>{value}</Text>
      </View>
      <Copy size={18} color={colors.primary} />
    </TouchableOpacity>
  )
}

const s = StyleSheet.create({
  amount:      { textAlign: 'center', paddingTop: 12 },
  wait:        { paddingVertical: 32 },
  state:       { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 4 },
  stateText:   { flex: 1, fontSize: 18, fontWeight: '700', color: colors.text },
  card:        { marginTop: 12 },
  copy:        { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, paddingVertical: 8 },
  value:       { marginTop: 2, fontSize: 16, fontWeight: '600', color: colors.text, fontVariant: ['tabular-nums'] },
  valueStrong: { fontSize: 20, fontWeight: '700' },
  note:        { marginTop: 8 },
  buttons:     { marginTop: 24, gap: 8 },
})
