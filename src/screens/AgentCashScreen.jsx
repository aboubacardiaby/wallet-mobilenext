import { useCallback, useEffect, useRef, useState } from 'react'
import { Alert, StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useIsFocused, useRoute } from '@react-navigation/native'
import { ScanLine } from 'lucide-react-native'
import api from '../api/client'
import PurpleGlow from '../components/PurpleGlow'
import QRScanner from '../components/QRScanner'
import { Button, Card, Field, Page, Row, Segmented, TopBar, ui } from '../components/ui'
import useRemembered from '../hooks/useRemembered'
import useStepBack from '../hooks/useStepBack'
import { CODE_LENGTH, readCashQr } from '../utils/cashCode'
import { colors } from '../theme/colors'

const OPTIONS = [{ id: 'in', label: 'Cash In' }, { id: 'out', label: 'Cash Out' }]
const money = (value, currency) => `${Number(value).toLocaleString(undefined, { maximumFractionDigits: 2 })} ${currency}`
const detailOf = (err, fallback) => {
  const detail = err.response?.data?.detail
  return typeof detail === 'string' ? detail : fallback
}

// For agents: take or give cash with the customer's code.
export default function AgentCashScreen() {
  const route = useRoute()
  const [type, setType] = useState(route.params?.type === 'out' ? 'out' : 'in')
  const [scanning, setScanning] = useState(false)
  // A code from the camera, looked up at once.
  const [scanned, setScanned] = useState(route.params?.code || null)
  const clearScanned = useCallback(() => setScanned(null), [])
  const [agent, setAgent] = useRemembered('agent', null)

  const loadAgent = useCallback(() => {
    api.get('cash/agent').then(({ data }) => setAgent(data)).catch(() => {})
  }, [setAgent])
  useEffect(loadAgent, [loadAgent])

  const closeScan = useCallback(() => setScanning(false), [])
  useStepBack(scanning, closeScan)

  const onScan = (text) => {
    setScanning(false)
    const cash = readCashQr(text)
    if (!cash) return Alert.alert('Not a cash code', 'Ask the customer to open Cash In or Cash Out and show that QR code.')
    setType(cash.type) // the code itself says if it is Cash In or Cash Out
    setScanned(cash.code)
  }

  if (scanning) return <ScanPage onScan={onScan} onBack={closeScan} />

  return (
    <Page
      title="Agent"
      hero={agent?.is_agent ? (
        <View style={s.balance}>
          <Text style={s.balanceLabel}>Your agent balance</Text>
          {agent.currency
            ? <Text style={ui.amountTopText} numberOfLines={1} adjustsFontSizeToFit>{money(agent.balance, agent.currency)}</Text>
            : <Text style={s.balanceLabel}>Not set up yet. Ask Kalipeh.</Text>}
        </View>
      ) : null}
    >
      <Segmented options={OPTIONS} value={type} onChange={setType} />
      <CashByCode key={type} type={type} scanned={scanned} onUsed={clearScanned} onScan={() => setScanning(true)} onDone={loadAgent} />
    </Page>
  )
}

function ScanPage({ onScan, onBack }) {
  const { top } = useSafeAreaInsets()
  const focused = useIsFocused()
  return (
    <View style={s.scan}>
      <PurpleGlow />
      <QRScanner active={focused} onScan={onScan} />
      <View style={[ui.column, { paddingTop: top + 12 }]}><TopBar title="Scan the code" onBack={onBack} /></View>
    </View>
  )
}

const KINDS = {
  in: {
    title: 'Take this much cash',
    hint: 'Count the cash first. Keep it only after you see "Confirmed".',
    button: sum => `I have the ${sum}`,
    done: sum => `Keep the ${sum} in cash. The money is in the customer's wallet.`,
    stop: 'Give the cash back',
    id: 'top_up_id',
  },
  out: {
    title: 'The customer wants this much cash',
    hint: 'Do not give the cash yet. Give it only after you see "Confirmed".',
    button: sum => `Confirm ${sum}`,
    done: sum => `Now give the customer ${sum} in cash. It was added to your agent balance.`,
    stop: 'Do not give cash',
    id: 'transaction_id',
  },
}

// The code says who the customer is and how much cash to take or give.
function CashByCode({ type, scanned, onUsed, onScan, onDone }) {
  const kind = KINDS[type]
  const length = CODE_LENGTH[type]
  const [code, setCode] = useState('')
  const [found, setFound] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const asked = useRef(null) // the code looked up last: an older answer does not count

  const find = useCallback(async (digits) => {
    asked.current = digits
    setError('')
    setLoading(true)
    try {
      const { data } = await api.post(`cash/${type}/find`, { code: digits })
      if (asked.current === digits) setFound({ ...data, code: digits })
    } catch (err) {
      if (asked.current === digits) setError(detailOf(err, 'Could not check the code. Check your internet, then try again.'))
    } finally {
      if (asked.current === digits) setLoading(false)
    }
  }, [type])

  useEffect(() => {
    if (!scanned) return
    setCode(scanned)
    find(scanned)
    onUsed()
  }, [scanned, find, onUsed])

  const change = (text) => {
    const digits = text.replace(/\D/g, '').slice(0, length)
    setCode(digits)
    setError('')
    if (digits.length === length) find(digits)
    else { asked.current = null; setLoading(false) }
  }

  const reset = () => { asked.current = null; setFound(null); setCode(''); setError('') }

  const confirm = async () => {
    setLoading(true)
    try {
      const { data } = await api.post(`cash/${type}/confirm`, { [kind.id]: found[kind.id], code: found.code })
      reset()
      Alert.alert('Confirmed', kind.done(money(data.amount, data.currency)))
      onDone()
    } catch (err) {
      if (err.response && err.response.status < 500) {
        reset()
        Alert.alert(kind.stop, detailOf(err, 'Not confirmed. Please try again.'))
      } else {
        // It may have gone through. The server does the same one only once, so trying again is safe.
        Alert.alert('No answer yet', 'Check your internet, then tap the button again. The money moves only once.')
      }
    } finally { setLoading(false) }
  }

  if (found) {
    const sum = money(found.amount, found.currency)
    return (
      <>
        <View style={s.take}>
          <Text style={ui.body}>{kind.title}</Text>
          <Text style={s.sum} numberOfLines={1} adjustsFontSizeToFit>{sum}</Text>
        </View>
        <Card>
          <Row first label="Customer" value={found.customer_name || 'No name'} />
          <Row label="Phone" value={found.customer_phone} />
          {found.fee > 0 && <Row label="Fee" value={money(found.fee, found.currency)} />}
          {found.added !== undefined && <Row label="Customer gets" value={money(found.added, found.currency)} strong />}
        </Card>
        <Text style={[ui.hint, s.count]}>{kind.hint}</Text>
        <Button title={kind.button(sum)} onPress={confirm} loading={loading} />
        {!loading && <Button title="Cancel" kind="text" onPress={reset} />}
      </>
    )
  }

  return (
    <>
      <Text style={[ui.body, s.intro]}>Scan the customer's QR code, or type the {length} digits under it.</Text>
      <Button title="Scan QR code" icon={ScanLine} onPress={onScan} disabled={loading} style={s.scanBtn} />
      <Field
        label="Customer's code"
        placeholder={`${length}-digit code`}
        keyboardType="number-pad"
        autoComplete="off"
        maxLength={length + 1} // room for the space in a pasted "1234 5678"
        value={code}
        onChangeText={change}
        inputStyle={code ? ui.pin : null}
        error={error}
        hint={loading ? 'Checking the code…' : null}
      />
      {!!error && code.length === length && <Button title="Check again" kind="secondary" onPress={() => find(code)} />}
    </>
  )
}

const s = StyleSheet.create({
  balance:      { alignItems: 'center', paddingTop: 12 },
  balanceLabel: { fontSize: 14, color: colors.onDarkSoft },
  scan:         { flex: 1, backgroundColor: colors.deep, overflow: 'hidden' },
  intro:        { marginBottom: 20 },
  scanBtn:      { marginBottom: 24 },
  take:         { alignItems: 'center', marginTop: 4, marginBottom: 12 },
  sum:          { fontSize: 36, fontWeight: '700', color: colors.primary, fontVariant: ['tabular-nums'] },
  count:        { marginTop: 12, marginBottom: 20, textAlign: 'center' },
})
