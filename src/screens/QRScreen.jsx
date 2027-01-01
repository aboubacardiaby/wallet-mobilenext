import { useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { useNavigation, useRoute } from '@react-navigation/native'
import Toast from 'react-native-toast-message'
import QRCode from 'react-native-qrcode-svg'
import { Camera, QrCode } from 'lucide-react-native'
import api from '../api/client'
import { useAuth } from '../context/AuthContext'
import QRScanner from '../components/QRScanner'
import COUNTRIES from '../data/countries'
import { qrPayment } from '../utils/qrPayment'
import { Button, Card, Field, Page, Segmented, ui } from '../components/ui'
import { colors } from '../theme/colors'

export default function QRScreen() {
  const navigation = useNavigation()
  const { user } = useAuth()
  const [tab, setTab] = useState(useRoute().params?.tab || 'receive')
  const [amount, setAmount] = useState('')
  const [qrPayload, setQrPayload] = useState(null)
  const [scanData, setScanData] = useState('')
  const [scanResult, setScanResult] = useState(null)
  const [cameraOpen, setCameraOpen] = useState(false)
  const [loading, setLoading] = useState(false)

  const generate = async () => {
    setLoading(true)
    try {
      const { data } = await api.post('qr/generate', { amount: parseFloat(amount) || 0 })
      setQrPayload(data.payload)
    } catch { Toast.show({ type: 'error', text1: 'Failed to generate QR' }) }
    finally { setLoading(false) }
  }

  const scan = async (text) => {
    if (!text.trim()) return Toast.show({ type: 'error', text1: 'Paste QR data first' })
    setLoading(true)
    try {
      const { data } = await api.post('qr/scan', { qr_data: text })
      setScanResult(data)
    } catch { Toast.show({ type: 'error', text1: 'Invalid QR data' }) }
    finally { setLoading(false) }
  }

  const onCameraScan = (text) => {
    setCameraOpen(false)
    setScanData(text)
    setScanResult(null)
    scan(text)
  }

  // Opens Send Money with the details filled in; the PIN and review step stay there.
  const pay = () => {
    const { error, params, note } = qrPayment(scanResult, user, COUNTRIES)
    if (error) return Toast.show({ type: 'error', text1: error })
    if (note) Toast.show({ type: 'info', text1: note })
    navigation.navigate('SendMoney', params)
  }

  return (
    <Page title="QR Code">
      <Segmented
        options={[{ id: 'receive', label: 'My QR' }, { id: 'pay', label: 'Scan & Pay' }]}
        value={tab}
        onChange={t => { setTab(t); setCameraOpen(false) }}
      />

      {tab === 'receive' && (
        <>
          <Card style={s.qrCard}>
            {qrPayload
              ? <QRCode value={JSON.stringify(qrPayload)} size={210} color={colors.navy} />
              : <View style={s.qrEmpty}><QrCode size={56} color={colors.primary} strokeWidth={1.5} /></View>}
            {qrPayload && amount
              ? <Text style={s.qrAmount}>{Number(amount).toLocaleString()} {user?.home_currency}</Text>
              : null}
            <Text style={s.qrPhone}>{user?.phone_number}</Text>
            <Text style={[ui.hint, s.centerText]}>
              {qrPayload ? 'Ask the sender to scan this code' : 'Create a code that others can scan to pay you'}
            </Text>
          </Card>
          {!qrPayload && (
            <Field
              label="Amount (optional)"
              placeholder="0"
              keyboardType="decimal-pad"
              value={amount}
              onChangeText={setAmount}
              right={user?.home_currency ? <Text style={ui.unit}>{user.home_currency}</Text> : null}
            />
          )}
          <Button
            title={qrPayload ? 'Make a new code' : 'Create QR code'}
            kind={qrPayload ? 'secondary' : 'primary'}
            onPress={generate}
            loading={loading}
          />
        </>
      )}

      {tab === 'pay' && (
        <>
          {cameraOpen
            ? <QRScanner onScan={onCameraScan} onClose={() => setCameraOpen(false)} />
            : <Button title="Scan with camera" icon={Camera} onPress={() => { setScanResult(null); setCameraOpen(true) }} />}

          {scanResult && (
            <Card style={s.found}>
              <Text style={ui.hint}>Pay to</Text>
              <Text style={s.foundName}>{scanResult.recipient?.full_name || 'Unknown'}</Text>
              <Text style={ui.hint}>{scanResult.recipient?.phone_number}</Text>
              {scanResult.amount > 0 && (
                <Text style={s.foundAmount}>{Number(scanResult.amount).toLocaleString()} {scanResult.currency}</Text>
              )}
              <Button title="Pay" onPress={pay} style={s.payBtn} />
            </Card>
          )}

          <Field
            style={s.paste}
            label="Or paste the QR text"
            placeholder="Paste the text here"
            multiline
            autoCapitalize="none"
            autoCorrect={false}
            value={scanData}
            onChangeText={v => { setScanData(v); setScanResult(null) }}
          />
          <Button title="Check code" kind="secondary" onPress={() => scan(scanData)} loading={loading} />
        </>
      )}
    </Page>
  )
}

const s = StyleSheet.create({
  qrCard:      { alignItems: 'center', paddingVertical: 28, marginBottom: 20 },
  qrEmpty:     { width: 120, height: 120, borderRadius: 24, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  qrAmount:    { fontSize: 24, fontWeight: '700', color: colors.text, marginTop: 20, marginBottom: -12 },
  qrPhone:     { fontSize: 16, fontWeight: '600', color: colors.text, marginTop: 20, marginBottom: 4 },
  centerText:  { textAlign: 'center' },
  found:       { marginTop: 20, paddingVertical: 16, borderColor: colors.primary, borderWidth: 1.5 },
  foundName:   { fontSize: 18, fontWeight: '700', color: colors.text, marginTop: 2 },
  foundAmount: { fontSize: 28, fontWeight: '700', color: colors.text, marginTop: 10, fontVariant: ['tabular-nums'] },
  payBtn:      { marginTop: 16 },
  paste:       { marginTop: 28 },
})
