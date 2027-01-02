import { useCallback, useEffect, useRef, useState } from 'react'
import { Alert, StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useIsFocused, useRoute } from '@react-navigation/native'
import Toast from 'react-native-toast-message'
import { ScanLine } from 'lucide-react-native'
import api from '../api/client'
import PurpleGlow from '../components/PurpleGlow'
import QRScanner from '../components/QRScanner'
import { Button, Card, Field, Page, Row, Segmented, TopBar, ui } from '../components/ui'
import useRemembered from '../hooks/useRemembered'
import useStepBack from '../hooks/useStepBack'
import { readCashInQr } from '../utils/cashCode'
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
  const [scanned, setScanned] = useState(route.params?.code || null) // a code from the camera, looked up at once
  const [agent, setAgent] = useRemembered('agent', null)

  const loadAgent = useCallback(() => {
    api.get('cash/agent').then(({ data }) => setAgent(data)).catch(() => {})
  }, [setAgent])
  useEffect(loadAgent, [loadAgent])

  const closeScan = useCallback(() => setScanning(false), [])
  useStepBack(scanning, closeScan)

  const onScan = (text) => {
    setScanning(false)
    const code = readCashInQr(text)
    if (code) setScanned(code)
    else Alert.alert('Not a Cash In code', 'Ask the customer to open Cash In and show that QR code.')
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
      {type === 'in'
        ? <TakeCash scanned={scanned} onUsed={() => setScanned(null)} onScan={() => setScanning(true)} onDone={loadAgent} />
        : <GiveCash />}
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

// Cash In: the code says who the customer is and how much cash to take.
function TakeCash({ scanned, onUsed, onScan, onDone }) {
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
      const { data } = await api.post('cash/in/find', { code: digits })
      if (asked.current === digits) setFound({ ...data, code: digits })
    } catch (err) {
      if (asked.current === digits) setError(detailOf(err, 'Could not check the code. Check your internet, then try again.'))
    } finally {
      if (asked.current === digits) setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (!scanned) return
    setCode(scanned)
    find(scanned)
    onUsed()
  }, [scanned, find, onUsed])

  const change = (text) => {
    const digits = text.replace(/\D/g, '').slice(0, 6)
    setCode(digits)
    setError('')
    if (digits.length === 6) find(digits)
    else { asked.current = null; setLoading(false) }
  }

  const reset = () => { asked.current = null; setFound(null); setCode(''); setError('') }

  const confirm = async () => {
    setLoading(true)
    try {
      const { data } = await api.post('cash/in/confirm', { top_up_id: found.top_up_id, code: found.code })
      reset()
      Alert.alert('Confirmed', `Keep the ${money(data.amount, data.currency)} in cash. The money is in the customer's wallet.`)
      onDone()
    } catch (err) {
      if (err.response && err.response.status < 500) {
        reset()
        Alert.alert('Give the cash back', detailOf(err, 'Not confirmed. Please try again.'))
      } else {
        // It may have gone through. The server confirms the same cash in only once, so trying again is safe.
        Alert.alert('No answer yet', 'Check your internet, then tap the button again. The money is added only once.')
      }
    } finally { setLoading(false) }
  }

  if (found) {
    const sum = money(found.amount, found.currency)
    return (
      <>
        <View style={s.take}>
          <Text style={ui.body}>Take this much cash</Text>
          <Text style={s.sum} numberOfLines={1} adjustsFontSizeToFit>{sum}</Text>
        </View>
        <Card>
          <Row first label="Customer" value={found.customer_name || 'No name'} />
          <Row label="Phone" value={found.customer_phone} />
          {found.fee > 0 && <Row label="Fee" value={money(found.fee, found.currency)} />}
          <Row label="Customer gets" value={money(found.added, found.currency)} strong />
        </Card>
        <Text style={[ui.hint, s.count]}>Count the cash first. Keep it only after you see "Confirmed".</Text>
        <Button title={`I have the ${sum}`} onPress={confirm} loading={loading} />
        {!loading && <Button title="Cancel" kind="text" onPress={reset} />}
      </>
    )
  }

  return (
    <>
      <Text style={[ui.body, s.intro]}>Scan the customer's QR code, or type the 6 digits under it.</Text>
      <Button title="Scan QR code" icon={ScanLine} onPress={onScan} disabled={loading} style={s.scanBtn} />
      <Field
        label="Customer's code"
        placeholder="6-digit code"
        keyboardType="number-pad"
        autoComplete="off"
        maxLength={6}
        value={code}
        onChangeText={change}
        inputStyle={code ? ui.pin : null}
        error={error}
        hint={loading ? 'Checking the code…' : null}
      />
      {!!error && code.length === 6 && <Button title="Check again" kind="secondary" onPress={() => find(code)} />}
    </>
  )
}

// Cash Out: the customer's phone number and code release the money.
function GiveCash() {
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
      Alert.alert('Confirmed', `Give the customer ${money(data.amount, data.currency)} in cash.`)
    } catch (err) {
      if (err.response) Alert.alert('Do not give cash', detailOf(err, 'Not confirmed. Please try again.'))
      // Without an answer it may have gone through, so neither side should act yet.
      else Alert.alert('No answer yet', 'Ask the customer to check their wallet before you give any cash.')
    } finally {
      setCode('')
      setLoading(false)
    }
  }

  return (
    <>
      <Text style={[ui.body, s.intro]}>Enter the customer's details first. Hand over the cash only after you see "Confirmed".</Text>
      <Field
        label="Customer phone"
        placeholder="Phone number with country code"
        keyboardType="phone-pad"
        autoComplete="off"
        value={phone}
        onChangeText={setPhone}
      />
      <Field
        label="Customer's code"
        placeholder="6-digit code"
        keyboardType="number-pad"
        autoComplete="off"
        maxLength={6}
        value={code}
        onChangeText={v => setCode(v.replace(/\D/g, ''))}
        inputStyle={code ? ui.pin : null}
      />
      <Button title="Confirm" onPress={submit} loading={loading} />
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
