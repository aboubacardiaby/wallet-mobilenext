import { useCallback, useEffect, useState } from 'react'
import {
  KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TouchableOpacity, View,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useIsFocused, useNavigation, useRoute } from '@react-navigation/native'
import Toast from 'react-native-toast-message'
import QRCode from 'react-native-qrcode-svg'
import { ArrowLeft, Keyboard, QrCode, ScanLine } from 'lucide-react-native'
import api from '../api/client'
import { useAuth } from '../context/AuthContext'
import PurpleGlow from '../components/PurpleGlow'
import QRScanner from '../components/QRScanner'
import Spinner from '../components/Spinner'
import COUNTRIES from '../data/countries'
import { qrPayment } from '../utils/qrPayment'
import { Button, Field, SheetHeader, ui } from '../components/ui'
import { colors } from '../theme/colors'

const TABS = [
  { id: 'pay',     label: 'Scan',  icon: ScanLine },
  { id: 'receive', label: 'My QR', icon: QrCode },
]

export default function QRScreen() {
  const navigation = useNavigation()
  const route = useRoute()
  const insets = useSafeAreaInsets()
  const focused = useIsFocused()
  const { user } = useAuth()
  const [tab, setTab] = useState(route.params?.tab || 'receive')
  const [sheet, setSheet] = useState(null) // 'amount', 'text', 'found' or 'wrong'
  const [amount, setAmount] = useState('')
  const [shownAmount, setShownAmount] = useState(0) // the amount inside the code on screen
  const [qrPayload, setQrPayload] = useState(null)
  const [failed, setFailed] = useState(false)
  const [scanData, setScanData] = useState('')
  const [scanResult, setScanResult] = useState(null)
  const [scanError, setScanError] = useState('')
  const [loading, setLoading] = useState(false)

  useEffect(() => { if (route.params?.tab) setTab(route.params.tab) }, [route.params])

  const generate = useCallback(async (value) => {
    setLoading(true)
    setFailed(false)
    try {
      const { data } = await api.post('qr/generate', { amount: value })
      setQrPayload(data.payload)
      setShownAmount(value)
      setSheet(null)
    } catch {
      setFailed(true)
      Toast.show({ type: 'error', text1: 'Failed to generate QR' })
    } finally { setLoading(false) }
  }, [])

  // Your code is ready as soon as the page opens. It asks the server for it only once.
  useEffect(() => {
    if (tab === 'receive' && !qrPayload && !loading && !failed) generate(0)
  }, [tab, qrPayload, loading, failed, generate])

  const scan = async (text) => {
    if (!text.trim()) return Toast.show({ type: 'error', text1: 'Paste QR data first' })
    setLoading(true)
    try {
      const { data } = await api.post('qr/scan', { qr_data: text })
      setScanResult(data)
      setSheet('found')
    } catch (err) {
      setScanError(err.response ? 'This is not a Kalipeh QR code, or the person has no account.' : 'Could not check the code. Check your connection.')
      setSheet('wrong')
    } finally { setLoading(false) }
  }

  // Opens Send Money with the details filled in; the PIN and review step stay there.
  const pay = () => {
    const { error, params, note } = qrPayment(scanResult, user, COUNTRIES)
    if (error) return Toast.show({ type: 'error', text1: error })
    if (note) Toast.show({ type: 'info', text1: note })
    setSheet(null)
    navigation.navigate('SendMoney', params)
  }

  const scanning = tab === 'pay'
  const closeSheet = () => setSheet(null)

  return (
    <View style={s.page}>
      <PurpleGlow />
      {scanning && <QRScanner active={focused && !sheet && !loading} onScan={scan} />}

      <View style={[ui.column, s.header, { paddingTop: insets.top + 12 }]}>
        <TouchableOpacity
          style={ui.backBtn}
          onPress={() => (navigation.canGoBack() ? navigation.goBack() : navigation.navigate('Main'))}
          activeOpacity={0.7}
          accessibilityRole="button"
          accessibilityLabel="Go back"
        >
          <ArrowLeft size={22} color={colors.onDark} />
        </TouchableOpacity>
        <Text style={s.title} accessibilityRole="header">{scanning ? 'Scan to pay' : 'My QR'}</Text>
        {scanning
          ? (
            <TouchableOpacity style={ui.backBtn} onPress={() => setSheet('text')} activeOpacity={0.7} accessibilityRole="button" accessibilityLabel="Type the code instead">
              <Keyboard size={22} color={colors.onDark} />
            </TouchableOpacity>
          )
          : <View style={ui.headerGap} />}
      </View>

      {scanning
        ? <View style={s.fill}>{loading && <Spinner color={colors.onDark} />}</View>
        : (
          <ScrollView style={ui.flex} contentContainerStyle={[ui.column, s.mine]} showsVerticalScrollIndicator={false}>
            <View style={s.card}>
              <Text style={s.name} numberOfLines={1}>{user?.full_name || 'My wallet'}</Text>
              <Text style={ui.hint}>{user?.phone_number}</Text>
              <View style={s.code}>
                {qrPayload
                  ? <QRCode value={JSON.stringify(qrPayload)} size={220} color={colors.deep} />
                  : failed
                    ? <Button title="Try again" kind="secondary" onPress={() => generate(0)} />
                    : <Spinner color={colors.primary} />}
              </View>
              {shownAmount > 0 && <Text style={s.amount}>{shownAmount.toLocaleString()} {qrPayload?.currency || user?.home_currency}</Text>}
              <Text style={[ui.hint, s.centerText]}>Ask the sender to scan this code</Text>
            </View>
            {qrPayload && (
              <TouchableOpacity style={s.setAmount} onPress={() => setSheet('amount')} activeOpacity={0.7} accessibilityRole="button">
                <Text style={s.setAmountText}>{shownAmount > 0 ? 'Change amount' : 'Set amount'}</Text>
              </TouchableOpacity>
            )}
          </ScrollView>
        )}

      {/* ── Scan or My QR ── */}
      <View style={[s.switch, { marginBottom: insets.bottom + 20 }]}>
        {TABS.map(({ id, label, icon: Icon }) => {
          const on = tab === id
          return (
            <TouchableOpacity key={id} style={[s.switchBtn, on && s.switchOn]} onPress={() => setTab(id)} activeOpacity={0.8} accessibilityRole="tab" accessibilityState={{ selected: on }}>
              <Icon size={20} color={on ? colors.primary : colors.onDark} />
              <Text style={[s.switchText, on && s.switchTextOn]}>{label}</Text>
            </TouchableOpacity>
          )
        })}
      </View>

      <Modal visible={!!sheet} transparent animationType="slide" onRequestClose={closeSheet}>
        <KeyboardAvoidingView style={s.overlay} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <Pressable style={StyleSheet.absoluteFill} onPress={closeSheet} accessibilityLabel="Close" />
          <View style={[s.sheet, { paddingBottom: insets.bottom + 20 }]}>
            <SheetHeader
              title={{ amount: 'Set amount', text: 'Type the code', found: 'Pay to', wrong: 'Code not found' }[sheet] || ''}
              onClose={closeSheet}
            />
            <View style={s.sheetBody}>
              {sheet === 'amount' && (
                <>
                  <Field
                    label="Amount (optional)"
                    placeholder="0"
                    keyboardType="decimal-pad"
                    value={amount}
                    onChangeText={setAmount}
                    right={qrPayload?.currency || user?.home_currency ? <Text style={ui.unit}>{qrPayload?.currency || user.home_currency}</Text> : null}
                  />
                  <Button title="Update code" onPress={() => generate(parseFloat(amount) || 0)} loading={loading} />
                </>
              )}
              {sheet === 'text' && (
                <>
                  <Field
                    label="Paste the QR text"
                    placeholder="Paste the text here"
                    multiline
                    autoCapitalize="none"
                    autoCorrect={false}
                    value={scanData}
                    onChangeText={setScanData}
                  />
                  <Button title="Check code" onPress={() => scan(scanData)} loading={loading} />
                </>
              )}
              {sheet === 'found' && (
                <>
                  <Text style={s.foundName}>{scanResult?.recipient?.full_name || 'Unknown'}</Text>
                  <Text style={ui.hint}>{scanResult?.recipient?.phone_number}</Text>
                  {scanResult?.amount > 0 && (
                    <Text style={s.foundAmount}>{Number(scanResult.amount).toLocaleString()} {scanResult.currency}</Text>
                  )}
                  <Button title="Pay" onPress={pay} style={s.pay} />
                  <Button title="Scan again" kind="text" onPress={closeSheet} />
                </>
              )}
              {sheet === 'wrong' && (
                <>
                  <Text style={s.wrong}>{scanError}</Text>
                  <Button title="Scan again" onPress={closeSheet} />
                </>
              )}
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  )
}

const s = StyleSheet.create({
  page:   { flex: 1, backgroundColor: colors.deep, overflow: 'hidden' },
  header: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  title:  { flex: 1, fontSize: 17, fontWeight: '700', textAlign: 'center', color: colors.onDark },
  fill:   { flex: 1, alignItems: 'center', justifyContent: 'center', pointerEvents: 'none' },

  mine:          { flexGrow: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 20 },
  card:          { width: '100%', maxWidth: 340, alignItems: 'center', padding: 24, borderRadius: 24, backgroundColor: colors.card },
  name:          { fontSize: 18, fontWeight: '700', color: colors.text, marginBottom: 2 },
  code:          { width: 220, height: 220, marginVertical: 20, alignItems: 'center', justifyContent: 'center' },
  amount:        { fontSize: 24, fontWeight: '700', color: colors.text, marginBottom: 6, fontVariant: ['tabular-nums'] },
  centerText:    { textAlign: 'center' },
  setAmount:     { minHeight: 44, marginTop: 16, paddingHorizontal: 24, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.18)', justifyContent: 'center' },
  setAmountText: { fontSize: 15, fontWeight: '600', color: colors.onDark },

  switch:       { flexDirection: 'row', alignSelf: 'center', marginTop: 12, padding: 4, borderRadius: 30, backgroundColor: '#3A2479' },
  switchBtn:    { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, width: 130, minHeight: 48, borderRadius: 26 },
  switchOn:     { backgroundColor: colors.card },
  switchText:   { fontSize: 15, fontWeight: '600', color: colors.onDark },
  switchTextOn: { color: colors.primary },

  overlay:     { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(17,10,45,0.5)' },
  sheet:       { width: '100%', maxWidth: 600, alignSelf: 'center', paddingTop: 8, borderTopLeftRadius: 24, borderTopRightRadius: 24, backgroundColor: colors.card },
  sheetBody:   { paddingHorizontal: 20 },
  foundName:   { fontSize: 22, fontWeight: '700', color: colors.text },
  foundAmount: { fontSize: 32, fontWeight: '700', color: colors.text, marginTop: 12, fontVariant: ['tabular-nums'] },
  pay:         { marginTop: 20 },
  wrong:       { fontSize: 16, lineHeight: 23, color: colors.textSoft, marginBottom: 20 },
})
