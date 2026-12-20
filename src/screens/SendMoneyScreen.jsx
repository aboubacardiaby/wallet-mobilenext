import { useState, useEffect, useCallback } from 'react'
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  ScrollView, KeyboardAvoidingView, Platform,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useNavigation, useRoute } from '@react-navigation/native'
import Toast from 'react-native-toast-message'
import {
  ArrowLeft, Send, Users, ChevronDown,
  CheckCircle, MapPin, Zap, RefreshCw, CreditCard, Wallet, Building2,
} from 'lucide-react-native'
import api from '../api/client'
import { parseAmount, paymentError, toInternational, usePaymentKey } from '../utils/payments'
import { countryOf } from '../utils/numbers'
import { useAuth } from '../context/AuthContext'
import Spinner from '../components/Spinner'
import { usePinPrompt, withPin } from '../components/PinPrompt'

const DEST_COUNTRIES = [
  { name: 'Senegal',       flag: '🇸🇳', currency: 'XOF', dial: '+221' },
  { name: "Côte d'Ivoire", flag: '🇨🇮', currency: 'XOF', dial: '+225' },
  { name: 'Mali',          flag: '🇲🇱', currency: 'XOF', dial: '+223' },
  { name: 'Burkina Faso',  flag: '🇧🇫', currency: 'XOF', dial: '+226' },
  { name: 'Niger',         flag: '🇳🇪', currency: 'XOF', dial: '+227' },
  { name: 'Togo',          flag: '🇹🇬', currency: 'XOF', dial: '+228' },
  { name: 'Benin',         flag: '🇧🇯', currency: 'XOF', dial: '+229' },
  { name: 'Guinea',        flag: '🇬🇳', currency: 'GNF', dial: '+224' },
  { name: 'Cameroon',      flag: '🇨🇲', currency: 'XAF', dial: '+237' },
  { name: 'Nigeria',       flag: '🇳🇬', currency: 'NGN', dial: '+234' },
  { name: 'Ghana',         flag: '🇬🇭', currency: 'GHS', dial: '+233' },
  { name: 'Kenya',         flag: '🇰🇪', currency: 'KES', dial: '+254' },
  { name: 'Morocco',       flag: '🇲🇦', currency: 'MAD', dial: '+212' },
  { name: 'South Africa',  flag: '🇿🇦', currency: 'ZAR', dial: '+27'  },
  { name: 'Egypt',         flag: '🇪🇬', currency: 'EGP', dial: '+20'  },
  { name: 'Ethiopia',      flag: '🇪🇹', currency: 'ETB', dial: '+251' },
  { name: 'Gambia',        flag: '🇬🇲', currency: 'GMD', dial: '+220' },
]

const CURRENCY_SYMBOLS = {
  USD: '$', EUR: '€', GBP: '£', CAD: 'C$', CHF: 'Fr',
  XOF: 'XOF', XAF: 'XAF', NGN: '₦', GHS: '₵', KES: 'KSh',
  MAD: 'MAD', ZAR: 'R', EGP: '£E', GNF: 'GNF', ETB: 'Br', GMD: 'D',
}

const CURRENCY_FLAGS = {
  USD: '🇺🇸', EUR: '🇪🇺', GBP: '🇬🇧', CAD: '🇨🇦', CHF: '🇨🇭',
  XOF: '🌍', XAF: '🌍', NGN: '🇳🇬', GHS: '🇬🇭', KES: '🇰🇪',
  MAD: '🇲🇦', ZAR: '🇿🇦', EGP: '🇪🇬', GNF: '🇬🇳', ETB: '🇪🇹', GMD: '🇬🇲',
}
const FEE_RATE = 0.015   // only for the estimate shown before the API's quote arrives

// ── Notification helpers ──────────────────────────────────────────────────────
// All fire-and-forget: notification failure must never block the transfer UX.

// 1. Sender receipt — email + in-app notification for the person who sent money
async function notifySender(transferData) {
  const type = transferData.pickup_code ? 'cash_pickup' : transferData.delivery === 'wave' ? 'wave' : 'wallet'
  try {
    await Promise.all([
      // Email receipt to sender
      api.post('/notifications/transfer-email', {
        recipient_type:   'sender',
        transfer_type:    type,
        transaction_ref:  transferData.transaction_ref,
        send_amount:      transferData.send_amount,
        send_currency:    transferData.send_currency,
        fee:              transferData.fee,
        received_amount:  transferData.received_amount,
        recv_currency:    transferData.recv_currency,
        recipient_name:   transferData.recipient_name,
        exchange_rate:    transferData.exchange_rate,
        pickup_code:      transferData.pickup_code || null,
      }),
      // In-app notification for sender
      api.post('/notifications', {
        type:    'transaction',
        title:   transferData.status === 'pending' ? 'Transfer being processed' : 'Transfer sent ✓',
        message: `${transferData.send_amount} ${transferData.send_currency} sent to ${transferData.recipient_name || 'recipient'}. Ref: ${(transferData.transaction_ref || '').slice(0, 12)}…`,
      }),
    ])
  } catch { /* silent */ }
}

// 2. Recipient notification — SMS/email + PIN for cash pickup
async function notifyRecipient(transferData, toPhone) {
  const type = transferData.pickup_code ? 'cash_pickup' : transferData.delivery === 'wave' ? 'wave' : 'wallet'
  try {
    await api.post('/notifications/recipient-notify', {
      to_phone:        toPhone,
      transfer_type:   type,
      transaction_ref: transferData.transaction_ref,
      received_amount: transferData.received_amount,
      recv_currency:   transferData.recv_currency,
      sender_name:     transferData.sender_name || null,
      // PIN sent to recipient only for cash pickup
      pickup_code:     transferData.pickup_code || null,
      wave_ref:        transferData.wave_payout_id || null,
    })
  } catch { /* silent */ }
}

function fmt(n, ccy) {
  if (n == null || isNaN(n)) return '—'
  const sym = CURRENCY_SYMBOLS[ccy] || ccy
  return `${sym} ${n.toLocaleString(undefined, { maximumFractionDigits: 2 })}`
}

export default function SendMoneyScreen() {
  const navigation = useNavigation()
  const route = useRoute()
  const insets = useSafeAreaInsets()
  const { user } = useAuth()
  const isSender = user?.user_type === 'sender'

  const [wallet, setWallet] = useState(null)
  const [toPhone, setToPhone] = useState(route.params?.to_phone || '')
  const [description, setDescription] = useState('')
  const [amount, setAmount] = useState('')
  // The number someone was chosen with says which country it goes to.
  const [destCountry, setDestCountry] = useState(() => countryOf(route.params?.to_phone, DEST_COUNTRIES) ?? DEST_COUNTRIES[0])
  const request = route.params?.request   // paying someone who asked for money
  const [canFund, setCanFund] = useState(false)   // whether the API can charge a saved method
  const [showCountryPicker, setShowCountryPicker] = useState(false)
  const [recipients, setRecipients] = useState([])
  const [paymentMethods, setPaymentMethods] = useState([])
  const [paymentType, setPaymentType] = useState('wallet') // 'wallet' | 'card' | 'ach'
  const [selectedPmId, setSelectedPmId] = useState(null) // id of a saved PM, or null for inline entry
  // Inline ACH fields
  const [achBank, setAchBank] = useState('')
  const [achRouting, setAchRouting] = useState('')
  const [achAccount, setAchAccount] = useState('')
  const [achHolder, setAchHolder] = useState('')
  const [achType, setAchType] = useState('checking')
  const [liveRate, setLiveRate] = useState(null)
  const [rateLoading, setRateLoading] = useState(false)
  const [quote, setQuote] = useState(null)
  const [quoteLoading, setQuoteLoading] = useState(false)
  const [quoteRound, setQuoteRound] = useState(0)   // raised to ask for a fresh price
  const [waveCheck, setWaveCheck] = useState(null)
  const [waveCheckLoading, setWaveCheckLoading] = useState(false)
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState(null)
  const paymentKey = usePaymentKey()
  const { askPin, pinPrompt } = usePinPrompt()

  const savedCards = paymentMethods.filter(m => m.type === 'card')
  const savedACH   = paymentMethods.filter(m => m.type === 'ach' || m.type === 'bank_transfer')

  const switchPaymentType = (type) => {
    setPaymentType(type)
    if (type === 'wallet') {
      setSelectedPmId(null)
    } else if (type === 'card') {
      const def = savedCards.find(m => m.is_default) || savedCards[0]
      setSelectedPmId(def?.id || null)
    } else if (type === 'ach') {
      const def = savedACH.find(m => m.is_default) || savedACH[0]
      setSelectedPmId(def?.id || null)
    }
  }

  const senderCcy = wallet?.currency || (isSender ? 'USD' : 'XOF')
  const destCcy = destCountry.currency
  const sendAmt = parseAmount(amount)
  const phone = toInternational(toPhone, destCountry.dial)
  // A quote counts only for what is on the screen now, not for what was typed before.
  const quoteKey = `${phone}|${sendAmt}|${destCcy}`
  const current = quote?.key === quoteKey ? quote : null
  const notFound = quote?.phone === phone && !quote.recipient_found
  const fee = current ? current.fee : parseFloat((sendAmt * FEE_RATE).toFixed(2))
  const netAmt = current ? current.net_send_amount : parseFloat((sendAmt - fee).toFixed(2))
  const recvCcy = current?.recv_currency ?? destCcy   // the recipient's wallet decides
  const effectiveRate = current?.exchange_rate ?? liveRate
  const receivedAmt = current ? current.received_amount
    : effectiveRate && netAmt > 0 ? parseFloat((netAmt * effectiveRate).toFixed(2)) : null

  useEffect(() => {
    if (!senderCcy || !destCcy) return
    if (senderCcy === destCcy) { setLiveRate(1.0); return }
    setRateLoading(true)
    api.get(`/exchange/convert?from=${senderCcy}&to=${destCcy}&amount=1`)
      .then(({ data }) => setLiveRate(data.rate))
      .catch(() => setLiveRate(null))
      .finally(() => setRateLoading(false))
  }, [senderCcy, destCcy])

  useEffect(() => {
    api.get('/wallet/balance').then(({ data }) => {
      setWallet(data)
      if (request?.currency === data.currency) setAmount(String(request.amount))
    }).catch(() => {})
    api.get('/user/recipients').then(({ data }) => setRecipients(data.recipients || [])).catch(() => {})
    api.get('/payment-methods').then(({ data }) => {
      setCanFund(!!data.can_fund)
      setPaymentMethods(data.payment_methods || [])
      const def = (data.payment_methods || []).find(m => m.is_default)
      if (def) setSelectedPmId(def.id)
    }).catch(() => {})
  }, [])

  useEffect(() => {
    if (phone.length < 8 || !sendAmt) { setQuote(null); setQuoteLoading(false); return }
    let stale = false   // a slow answer for an older phone or amount must not replace a newer one
    const t = setTimeout(async () => {
      setQuoteLoading(true)
      try {
        const { data } = await api.get('/transfer/quote', {
          params: { to_phone: phone, amount: sendAmt, recv_currency: destCcy },
        })
        if (!stale) setQuote({ ...data, key: quoteKey, phone })
      } catch { if (!stale) setQuote(null) }
      finally { if (!stale) setQuoteLoading(false) }
    }, 600)
    return () => { stale = true; clearTimeout(t) }
  }, [phone, sendAmt, destCcy, quoteKey, quoteRound])

  // The API answers 409 when the price on the screen has expired or was already used.
  const refreshQuoteAfter = err => { if (err.response?.status === 409) setQuoteRound(n => n + 1) }

  // Wave check — runs when quote confirms no account found
  useEffect(() => {
    setWaveCheck(null)
    if (!notFound) { setWaveCheckLoading(false); return }
    let stale = false
    setWaveCheckLoading(true)
    api.get('/transfer/wave/check', { params: { phone, country: destCountry.name } })
      .then(({ data }) => { if (!stale) setWaveCheck(data) })
      .catch(() => { if (!stale) setWaveCheck({ has_wave: false, failed: true }) })
      .finally(() => { if (!stale) setWaveCheckLoading(false) })
    return () => { stale = true }
  }, [notFound, phone, destCountry.name])

  const submit = async () => {
    if (!toPhone) return Toast.show({ type: 'error', text1: 'Enter recipient phone' })
    if (!sendAmt) return Toast.show({ type: 'error', text1: 'Enter a valid amount' })
    // Before anything is charged: is there an account to send to?
    if (notFound) return Toast.show({ type: 'error', text1: 'No Kalipeh account. Choose cash pickup or Wave.' })
    if (!current) return Toast.show({ type: 'error', text1: 'Still checking the recipient. Try again in a moment.' })
    const pin = await askPin(`Send ${fmt(sendAmt, senderCcy)}`)
    if (!pin) return
    const key = withPin(pin, paymentKey.headersFor('send', phone, sendAmt))
    setLoading(true)
    try {
      if (paymentType !== 'wallet') {
        let pmId = selectedPmId
        if (!pmId && paymentType === 'ach') {
          if (achRouting.length !== 9) { Toast.show({ type: 'error', text1: 'Routing number must be 9 digits' }); setLoading(false); return }
          if (!achBank.trim()) { Toast.show({ type: 'error', text1: 'Enter the bank name' }); setLoading(false); return }
          if (!achAccount) { Toast.show({ type: 'error', text1: 'Enter account number' }); setLoading(false); return }
          const { data: added } = await api.post('/payment-methods/bank', {
            bank_name: achBank.trim(),
            holder_name: achHolder,
            routing_number: achRouting,
            account_number: achAccount,
            account_type: achType,
            set_default: false,
          })
          pmId = added.payment_method.id
          setPaymentMethods(list => [...list, added.payment_method])
          setSelectedPmId(pmId)
        }
        if (!pmId) { Toast.show({ type: 'error', text1: 'Choose a payment method' }); return }
        await api.post('/user/verify-pin', { pin })   // before the card or bank is charged
        await api.post(`/payment-methods/${pmId}/top-up`, { amount: sendAmt })
        // The money is in the wallet now: if sending fails, trying again must not charge twice.
        setPaymentType('wallet')
        api.get('/wallet/balance').then(({ data }) => setWallet(data)).catch(() => {})
        Toast.show({ type: 'success', text1: 'Wallet funded!' })
      }
      const { data } = await api.post('/transfer/send', {
        to_phone: phone, amount: sendAmt, description, quote_id: current.quote_id,
      }, key)
      paymentKey.answered()
      notifySender(data)
      notifyRecipient(data, phone)
      if (request && phone === request.other_phone) api.post(`/transfer/request/${request.id}/close`, { paid: true }).catch(() => {})
      setResult(data)
      Toast.show({ type: 'success', text1: 'Transfer sent!' })
    } catch (err) {
      paymentKey.answered(err)
      refreshQuoteAfter(err)
      Toast.show({ type: 'error', text1: paymentError(err, 'Transfer failed') })
    } finally { setLoading(false) }
  }

  if (result) {
    const isPickup = !!result.pickup_code
    const isWave   = result.delivery === 'wave'
    const isWaiting = isWave && result.status === 'pending'
    return (
      <View style={[s.successContainer, { paddingTop: insets.top + 16 }]}>
        <View style={[s.successIcon, { backgroundColor: isPickup ? '#FEF3C7' : isWave ? '#DBEAFE' : '#DCFCE7' }]}>
          {isPickup ? <MapPin size={36} color="#D97706" /> : isWave ? <Zap size={36} color="#2563EB" /> : <CheckCircle size={36} color="#16A34A" />}
        </View>
        <Text style={s.successTitle}>{isPickup ? 'Cash Pickup Ready!' : isWaiting ? 'Wave Transfer Processing' : isWave ? 'Wave Transfer Sent!' : 'Transfer Successful!'}</Text>
        <Text style={s.successSub}>{isPickup ? 'Share the pickup code with the recipient' : isWaiting ? 'Wave has not confirmed it yet. Follow it in your history; if it fails, you get the money back.' : isWave ? "Funds sent to recipient's Wave account" : 'Your money is on its way'}</Text>

        {isPickup && (
          <View style={s.pickupBox}>
            <Text style={s.pickupLabel}>PICKUP CODE</Text>
            <Text style={s.pickupCode}>{result.pickup_code}</Text>
          </View>
        )}
        {isWave && result.wave_payout_id && (
          <View style={[s.pickupBox, { backgroundColor: '#2563EB' }]}>
            <Text style={s.pickupLabel}>WAVE REFERENCE</Text>
            <Text style={[s.pickupCode, { fontSize: 14 }]}>{result.wave_payout_id}</Text>
          </View>
        )}

        <View style={[s.resultAmountBox, { backgroundColor: isWave ? '#2563EB' : '#4F46E5' }]}>
          <Text style={s.resultAmountLabel}>{isPickup ? 'Amount to collect' : 'Recipient receives'}</Text>
          <Text style={s.resultAmount}>{result.received_amount?.toLocaleString(undefined, { maximumFractionDigits: 2 })} <Text style={{ fontSize: 18 }}>{result.recv_currency}</Text></Text>
        </View>

        {/* Agent location for cash pickup */}
        {result.agent && (
          <View style={[s.summaryCard, { flexDirection: 'row', alignItems: 'flex-start', gap: 10, marginBottom: 8 }]}>
            <View style={{ width: 36, height: 36, backgroundColor: '#FEF3C7', borderRadius: 12, alignItems: 'center', justifyContent: 'center' }}>
              <MapPin size={16} color="#D97706" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 14, fontWeight: '700', color: '#111827' }}>{result.agent.name}</Text>
              <Text style={{ fontSize: 12, color: '#6B7280' }}>{result.agent.address}</Text>
              <Text style={{ fontSize: 12, color: '#4F46E5', fontWeight: '500', marginTop: 2 }}>{result.agent.phone}</Text>
            </View>
          </View>
        )}

        <View style={s.summaryCard}>
          <SummaryRow label="To"          value={result.recipient_name || toPhone} />
          <SummaryRow label="You sent"    value={fmt(result.send_amount, result.send_currency)} bold />
          <SummaryRow label="Fee"         value={fmt(result.fee, result.send_currency)} />
          {result.recv_currency !== result.send_currency && (
            <SummaryRow label="Rate" value={`1 ${result.send_currency} = ${result.exchange_rate?.toFixed(4)} ${result.recv_currency}`} />
          )}
          <SummaryRow label="Ref" value={(result.transaction_ref || '').slice(0, 16) + '…'} />
        </View>

        <TouchableOpacity style={[s.btn, { alignSelf: 'stretch' }]} onPress={() => navigation.navigate('Main')}>
          <Text style={s.btnText}>Back to Home</Text>
        </TouchableOpacity>
      </View>
    )
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView style={{ flex: 1, backgroundColor: '#F9FAFB' }} keyboardShouldPersistTaps="handled">
        {/* Header */}
        <View style={[s.header, { paddingTop: insets.top + 8 }]}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={s.backBtn}>
            <ArrowLeft size={20} color="#374151" />
          </TouchableOpacity>
          <Text style={s.headerTitle}>Send Money</Text>
          <View style={{ width: 36 }} />
        </View>

        <View style={s.content}>
          {/* Balance */}
          {wallet && (
            <View style={s.balanceChip}>
              <Text style={s.balanceLabel}>Your balance</Text>
              <Text style={s.balanceValue}>{Number(wallet.balance).toLocaleString()} {senderCcy}</Text>
            </View>
          )}

          {request && (
            <Text style={[s.inputLabel, { marginBottom: 16 }]}>
              {request.other_name || request.other_phone} asks for {Number(request.amount).toLocaleString()} {request.currency}
              {request.description ? `: ${request.description}` : ''}
            </Text>
          )}

          {/* Recent recipients */}
          {recipients.length > 0 && (
            <View>
              <View style={s.sectionRow}>
                <Text style={s.sectionLabel}>Recent</Text>
                <TouchableOpacity onPress={() => navigation.navigate('Recipients')}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                    <Users size={12} color="#4F46E5" />
                    <Text style={s.manageLink}>Manage</Text>
                  </View>
                </TouchableOpacity>
              </View>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 16 }}>
                {recipients.map(r => {
                  const initials = (r.full_name || r.phone_number).split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase()
                  return (
                    <TouchableOpacity key={r.id} style={[s.recipientChip, toPhone === r.phone_number && s.recipientChipActive]} onPress={() => {
                      setToPhone(r.phone_number)
                      // Auto-select destination country from recipient's saved country
                      const match = DEST_COUNTRIES.find(c => c.name === r.country_name) ?? countryOf(r.phone_number, DEST_COUNTRIES)
                      if (match) setDestCountry(match)
                    }}>
                      <View style={[s.recipientAvatar, { backgroundColor: r.avatar_color || '#4F46E5' }]}>
                        <Text style={s.recipientInitials}>{initials}</Text>
                      </View>
                      <Text style={s.recipientName} numberOfLines={1}>{r.full_name || r.phone_number}</Text>
                    </TouchableOpacity>
                  )
                })}
              </ScrollView>
            </View>
          )}

          {/* To phone */}
          <Text style={s.inputLabel}>To Phone Number</Text>
          <TextInput style={s.input} placeholder="+221 77 000 00 00" placeholderTextColor="#9CA3AF" keyboardType="phone-pad" value={toPhone} onChangeText={setToPhone} />
          {phone !== toPhone.replace(/[\s\-().]/g, '') && (
            <Text style={{ fontSize: 12, color: '#6B7280', marginTop: 4 }}>Sending to {phone}</Text>
          )}

          {/* Quote info */}
          {quoteLoading && <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 6 }}><Spinner size="sm" /><Text style={{ fontSize: 12, color: '#9CA3AF' }}>Verifying recipient…</Text></View>}
          {current?.recipient_found && (
            <View style={s.verifiedBadge}>
              <CheckCircle size={14} color="#16A34A" />
              <Text style={s.verifiedText}>{current.recipient_name || phone} — wallet found</Text>
            </View>
          )}
          {/* Wave check — shown when no Kalipeh account found */}
          {waveCheckLoading && (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 6 }}>
              <Spinner size="sm" />
              <Text style={{ fontSize: 12, color: '#9CA3AF' }}>Checking Wave account…</Text>
            </View>
          )}
          {waveCheck && !waveCheckLoading && (
            <View style={[s.verifiedBadge, { backgroundColor: waveCheck.has_wave ? '#DBEAFE' : '#FEF3C7', padding: 8, borderRadius: 10, marginTop: 6 }]}>
              {waveCheck.has_wave
                ? <><Zap size={14} color="#2563EB" /><Text style={[s.verifiedText, { color: '#2563EB' }]}>Wave account found — will send via Wave</Text></>
                : <><Text style={[s.verifiedText, { color: '#D97706' }]}>{waveCheck.failed ? 'No Kalipeh account. Wave could not be checked.' : 'No Kalipeh or Wave account found'}</Text></>
              }
            </View>
          )}

          {/* Destination country */}
          <Text style={[s.inputLabel, { marginTop: 16 }]}>Destination Country</Text>
          <TouchableOpacity style={s.countryPicker} onPress={() => setShowCountryPicker(!showCountryPicker)}>
            <Text style={{ fontSize: 20 }}>{destCountry.flag}</Text>
            <Text style={s.countryName}>{destCountry.name}</Text>
            <Text style={s.currencyCode}>{destCcy}</Text>
            <ChevronDown size={16} color="#9CA3AF" />
          </TouchableOpacity>
          {showCountryPicker && (
            <View style={s.pickerDropdown}>
              <ScrollView style={{ maxHeight: 200 }} nestedScrollEnabled>
                {DEST_COUNTRIES.map(c => (
                  <TouchableOpacity key={c.name} style={s.pickerOption} onPress={() => { setDestCountry(c); setShowCountryPicker(false) }}>
                    <Text style={{ fontSize: 16 }}>{c.flag}</Text>
                    <Text style={{ fontSize: 14, flex: 1, color: '#111827', fontWeight: '500' }}>{c.name}</Text>
                    <Text style={{ fontSize: 12, color: '#9CA3AF' }}>{c.currency}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>
          )}

          {/* Amount */}
          <Text style={[s.inputLabel, { marginTop: 16 }]}>Amount ({senderCcy})</Text>
          <TextInput style={s.input} placeholder="0.00" placeholderTextColor="#9CA3AF" keyboardType="decimal-pad" value={amount} onChangeText={setAmount} />

          {/* Fee summary */}
          {sendAmt > 0 && (
            <View style={s.feeCard}>
              <FeeRow label={current ? 'Fee' : 'Estimated fee'} value={fmt(fee, senderCcy)} />
              <FeeRow label="Net sent" value={fmt(netAmt, senderCcy)} />
              <View style={s.feeDivider} />
              <FeeRow
                label={`Recipient gets (${recvCcy})`}
                value={!current && rateLoading ? '…' : receivedAmt != null ? fmt(receivedAmt, recvCcy) : '—'}
                highlight
              />
              {effectiveRate && senderCcy !== recvCcy && (
                <Text style={s.rateHint}>Rate: 1 {senderCcy} = {effectiveRate.toFixed(4)} {recvCcy}</Text>
              )}
            </View>
          )}

          {/* Alternate delivery — shown when no Kalipeh account found */}
          {notFound && sendAmt > 0 && (
            <View style={{ marginTop: 16, gap: 10 }}>
              <Text style={[s.inputLabel, { textAlign: 'center', textTransform: 'uppercase', letterSpacing: 0.5, fontSize: 11, color: '#9CA3AF' }]}>No account — choose delivery</Text>
              {waveCheck?.has_wave ? (
                <>
                  <WaveSection key={phone} toPhone={phone} sendCcy={senderCcy} amount={sendAmt} destCountry={destCountry} receivedAmt={receivedAmt} quoteId={current?.quote_id} onRefused={refreshQuoteAfter} defaultOpen onSuccess={r => setResult(r)} />
                  <CashPickupSection toPhone={phone} sendCcy={senderCcy} amount={sendAmt} destCountry={destCountry} receivedAmt={receivedAmt} quoteId={current?.quote_id} onRefused={refreshQuoteAfter} onSuccess={r => setResult(r)} />
                </>
              ) : (
                <>
                  <CashPickupSection toPhone={phone} sendCcy={senderCcy} amount={sendAmt} destCountry={destCountry} receivedAmt={receivedAmt} quoteId={current?.quote_id} onRefused={refreshQuoteAfter} onSuccess={r => setResult(r)} />
                  <WaveSection key={phone} toPhone={phone} sendCcy={senderCcy} amount={sendAmt} destCountry={destCountry} receivedAmt={receivedAmt} quoteId={current?.quote_id} onRefused={refreshQuoteAfter} onSuccess={r => setResult(r)} />
                </>
              )}
            </View>
          )}

          {/* Description */}
          <Text style={[s.inputLabel, { marginTop: 16 }]}>Reason (optional)</Text>
          <TextInput style={s.input} placeholder="Rent, groceries…" placeholderTextColor="#9CA3AF" value={description} onChangeText={setDescription} />

          {/* Payment method selector */}
          {canFund && (
            <View style={{ marginTop: 16 }}>
              <Text style={s.inputLabel}>Fund transfer with</Text>
              <View style={s.pmRow}>
                {/* Wallet tile */}
                <TouchableOpacity style={[s.pmTile, paymentType === 'wallet' && s.pmTileActive]} onPress={() => switchPaymentType('wallet')} activeOpacity={0.8}>
                  <Wallet size={22} color={paymentType === 'wallet' ? '#4F46E5' : '#9CA3AF'} />
                  <Text style={[s.pmTileLabel, paymentType === 'wallet' && s.pmTileLabelActive]}>Wallet</Text>
                  <Text style={s.pmTileSub} numberOfLines={1}>{wallet ? `${Number(wallet.balance).toLocaleString()} ${senderCcy}` : 'Balance'}</Text>
                </TouchableOpacity>
                {/* Credit Card tile */}
                {savedCards.length > 0 && <TouchableOpacity style={[s.pmTile, paymentType === 'card' && s.pmTileActive]} onPress={() => switchPaymentType('card')} activeOpacity={0.8}>
                  <CreditCard size={22} color={paymentType === 'card' ? '#4F46E5' : '#9CA3AF'} />
                  <Text style={[s.pmTileLabel, paymentType === 'card' && s.pmTileLabelActive]}>Credit Card</Text>
                  <Text style={s.pmTileSub}>{savedCards.length} saved</Text>
                </TouchableOpacity>}
                {/* Bank ACH tile */}
                <TouchableOpacity style={[s.pmTile, paymentType === 'ach' && s.pmTileActive]} onPress={() => switchPaymentType('ach')} activeOpacity={0.8}>
                  <Building2 size={22} color={paymentType === 'ach' ? '#4F46E5' : '#9CA3AF'} />
                  <Text style={[s.pmTileLabel, paymentType === 'ach' && s.pmTileLabelActive]}>Bank (ACH)</Text>
                  <Text style={s.pmTileSub}>{savedACH.length > 0 ? `${savedACH.length} saved` : 'Enter details'}</Text>
                </TouchableOpacity>
              </View>

              {/* Saved cards. New ones need Stripe's SDK; card numbers must never go to our API. */}
              {paymentType === 'card' && (
                <View style={s.pmForm}>
                  {savedCards.length > 0 && (
                    <>
                      {savedCards.map(m => (
                        <TouchableOpacity key={m.id} style={[s.savedPmRow, selectedPmId === m.id && s.savedPmRowActive]} onPress={() => setSelectedPmId(m.id)}>
                          <CreditCard size={14} color={selectedPmId === m.id ? '#4F46E5' : '#9CA3AF'} />
                          <Text style={[s.savedPmLabel, selectedPmId === m.id && { color: '#4F46E5' }]}>{m.label}</Text>
                          {selectedPmId === m.id && <CheckCircle size={14} color="#4F46E5" />}
                        </TouchableOpacity>
                      ))}
                    </>
                  )}
                </View>
              )}

              {/* Inline Bank ACH form */}
              {paymentType === 'ach' && (
                <View style={s.pmForm}>
                  {savedACH.length > 0 && (
                    <>
                      {savedACH.map(m => (
                        <TouchableOpacity key={m.id} style={[s.savedPmRow, selectedPmId === m.id && s.savedPmRowActive]} onPress={() => setSelectedPmId(m.id)}>
                          <Building2 size={14} color={selectedPmId === m.id ? '#4F46E5' : '#9CA3AF'} />
                          <Text style={[s.savedPmLabel, selectedPmId === m.id && { color: '#4F46E5' }]}>{m.label}</Text>
                          {selectedPmId === m.id && <CheckCircle size={14} color="#4F46E5" />}
                        </TouchableOpacity>
                      ))}
                      <TouchableOpacity onPress={() => setSelectedPmId(selectedPmId ? null : (savedACH[0]?.id || null))} style={{ alignSelf: 'flex-start', marginBottom: 6 }}>
                        <Text style={{ fontSize: 12, color: '#4F46E5', fontWeight: '600' }}>{selectedPmId ? '+ Use a different account' : '← Use saved account'}</Text>
                      </TouchableOpacity>
                    </>
                  )}
                  {!selectedPmId && (
                    <View style={{ gap: 8 }}>
                      <TextInput style={s.pmInput} placeholder="Bank name" placeholderTextColor="#9CA3AF" value={achBank} onChangeText={setAchBank} />
                      <TextInput style={s.pmInput} placeholder="Account holder name" placeholderTextColor="#9CA3AF" value={achHolder} onChangeText={setAchHolder} />
                      <TextInput style={s.pmInput} placeholder="Routing number (9 digits)" placeholderTextColor="#9CA3AF" keyboardType="number-pad" maxLength={9} value={achRouting} onChangeText={v => setAchRouting(v.replace(/\D/g, '').slice(0, 9))} />
                      <TextInput style={s.pmInput} placeholder="Account number" placeholderTextColor="#9CA3AF" keyboardType="number-pad" value={achAccount} onChangeText={v => setAchAccount(v.replace(/\D/g, ''))} />
                      <View style={s.pmSegmentRow}>
                        <TouchableOpacity style={[s.pmSegment, achType === 'checking' && s.pmSegmentActive]} onPress={() => setAchType('checking')}>
                          <Text style={[s.pmSegmentText, achType === 'checking' && s.pmSegmentTextActive]}>Checking</Text>
                        </TouchableOpacity>
                        <TouchableOpacity style={[s.pmSegment, achType === 'savings' && s.pmSegmentActive]} onPress={() => setAchType('savings')}>
                          <Text style={[s.pmSegmentText, achType === 'savings' && s.pmSegmentTextActive]}>Savings</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  )}
                </View>
              )}
            </View>
          )}

          <TouchableOpacity style={[s.btn, loading && s.btnDisabled]} onPress={submit} disabled={loading}>
            {loading
              ? <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}><Spinner size="sm" color="#fff" /><Text style={s.btnText}>Sending…</Text></View>
              : <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}><Send size={16} color="#fff" /><Text style={s.btnText}>Send Money</Text></View>
            }
          </TouchableOpacity>
        </View>
      </ScrollView>
      {pinPrompt}
    </KeyboardAvoidingView>
  )
}

function FeeRow({ label, value, highlight }) {
  return (
    <View style={s.feeRow}>
      <Text style={[s.feeLabel, highlight && { fontWeight: '700', color: '#111827' }]}>{label}</Text>
      <Text style={[s.feeValue, highlight && { fontWeight: '700', color: '#4F46E5', fontSize: 15 }]}>{value}</Text>
    </View>
  )
}

function SummaryRow({ label, value, bold }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6 }}>
      <Text style={{ fontSize: 14, color: '#6B7280' }}>{label}</Text>
      <Text style={{ fontSize: 14, fontWeight: bold ? '700' : '500', color: '#111827' }}>{value}</Text>
    </View>
  )
}

function CashPickupSection({ toPhone, amount, sendCcy, destCountry, receivedAmt, quoteId, onRefused, onSuccess }) {
  const paymentKey = usePaymentKey()
  const { askPin, pinPrompt } = usePinPrompt()
  const [open, setOpen] = useState(false)
  const [recipientName, setRecipientName] = useState('')
  const [agents, setAgents] = useState([])
  const [selectedAgent, setSelectedAgent] = useState(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!open) return
    api.get(`/transfer/agents?country=${encodeURIComponent(destCountry.name)}`)
      .then(({ data }) => {
        setAgents(data.agents || [])
        setSelectedAgent(data.agents?.[0] ?? null)   // never keep an agent from another country
      })
      .catch(() => {})
  }, [open, destCountry.name])

  const submit = async () => {
    if (!recipientName.trim()) return Toast.show({ type: 'error', text1: 'Enter recipient name' })
    if (!selectedAgent) return Toast.show({ type: 'error', text1: 'Select a pickup location' })
    const pin = await askPin(`Send ${amount} ${sendCcy} for pickup`)
    if (!pin) return
    setSaving(true)
    try {
      const { data } = await api.post('/transfer/cash-pickup', {
        to_phone: toPhone, recipient_name: recipientName,
        amount, recv_currency: destCountry.currency, agent_id: selectedAgent.id, quote_id: quoteId,
      }, withPin(pin, paymentKey.headersFor('pickup', toPhone, amount, destCountry.currency, selectedAgent.id, recipientName)))
      paymentKey.answered()
      notifySender(data)
      notifyRecipient(data, toPhone)
      Toast.show({ type: 'success', text1: 'Cash pickup created!' })
      onSuccess(data)
    } catch (err) {
      paymentKey.answered(err)
      onRefused(err)
      Toast.show({ type: 'error', text1: paymentError(err, 'Failed to create cash pickup') })
    } finally { setSaving(false) }
  }

  if (!open) {
    return (
      <TouchableOpacity style={cp.trigger} onPress={() => setOpen(true)} activeOpacity={0.8}>
        <View style={cp.triggerIcon}><MapPin size={20} color="#fff" /></View>
        <View style={{ flex: 1 }}>
          <Text style={cp.triggerTitle}>Send as Cash Pickup</Text>
          <Text style={cp.triggerSub}>Recipient collects cash at a local agent with a PIN code</Text>
        </View>
        <ChevronDown size={16} color="#D97706" />
      </TouchableOpacity>
    )
  }

  return (
    <View style={cp.expanded}>
      {pinPrompt}
      <View style={cp.header}>
        <MapPin size={16} color="#fff" />
        <Text style={cp.headerTitle}>Cash Pickup</Text>
        <TouchableOpacity onPress={() => setOpen(false)}><ChevronDown size={16} color="rgba(255,255,255,0.7)" style={{ transform: [{ rotate: '180deg' }] }} /></TouchableOpacity>
      </View>
      <View style={{ padding: 12, gap: 10 }}>
        <View style={cp.amountRow}>
          <Text style={{ fontSize: 12, color: '#78716C' }}>They collect</Text>
          <Text style={{ fontSize: 14, fontWeight: '700', color: '#92400E' }}>
            {destCountry.flag} {receivedAmt?.toLocaleString(undefined, { maximumFractionDigits: 2 }) ?? '—'} {destCountry.currency}
          </Text>
        </View>
        <TextInput style={cp.input} placeholder="Recipient full name" placeholderTextColor="#9CA3AF" value={recipientName} onChangeText={setRecipientName} />
        <Text style={{ fontSize: 12, fontWeight: '500', color: '#92400E' }}>Pickup location · {destCountry.name}</Text>
        {agents.length === 0
          ? <Text style={{ fontSize: 12, color: '#D97706' }}>No agents available for this country yet</Text>
          : agents.map(a => (
            <TouchableOpacity key={a.id} style={[cp.agentRow, selectedAgent?.id === a.id && cp.agentRowActive]} onPress={() => setSelectedAgent(a)}>
              <MapPin size={12} color="#D97706" />
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 12, fontWeight: '600', color: '#111827' }}>{a.name}</Text>
                <Text style={{ fontSize: 11, color: '#6B7280' }}>{a.address}</Text>
                <Text style={{ fontSize: 11, color: '#D97706', fontWeight: '500' }}>{a.phone}</Text>
              </View>
              <View style={[cp.radio, selectedAgent?.id === a.id && cp.radioActive]} />
            </TouchableOpacity>
          ))
        }
        <TouchableOpacity style={[cp.submitBtn, (saving || !recipientName.trim() || !selectedAgent) && { opacity: 0.5 }]} onPress={submit} disabled={saving || !recipientName.trim() || !selectedAgent}>
          {saving ? <Spinner size="sm" color="#fff" /> : <><MapPin size={14} color="#fff" /><Text style={cp.submitBtnText}>Confirm Cash Pickup</Text></>}
        </TouchableOpacity>
      </View>
    </View>
  )
}

function WaveSection({ toPhone, amount, sendCcy, destCountry, receivedAmt, quoteId, onRefused, defaultOpen = false, onSuccess }) {
  const paymentKey = usePaymentKey()
  const { askPin, pinPrompt } = usePinPrompt()
  const [open, setOpen] = useState(defaultOpen)
  const [wavePhone, setWavePhone] = useState(toPhone)
  const [saving, setSaving] = useState(false)

  const submit = async () => {
    if (!wavePhone.trim()) return Toast.show({ type: 'error', text1: 'Enter Wave phone number' })
    const to = toInternational(wavePhone, destCountry.dial)
    const pin = await askPin(`Send ${amount} ${sendCcy} to ${to}`)
    if (!pin) return
    setSaving(true)
    try {
      const { data } = await api.post('/transfer/wave', {
        to_phone: to, amount, recv_currency: destCountry.currency, quote_id: quoteId,
      }, withPin(pin, paymentKey.headersFor('wave', to, amount, destCountry.currency)))
      paymentKey.answered()
      // While Wave has not answered, the API returns only the reference and the status.
      const sent = {
        send_amount: amount, send_currency: sendCcy, recipient_name: to,
        received_amount: receivedAmt, recv_currency: destCountry.currency,
        ...data, delivery: 'wave',
      }
      notifySender(sent)
      if (sent.status === 'completed') notifyRecipient(sent, to)
      Toast.show({ type: 'success', text1: sent.status === 'pending' ? 'Wave is processing the transfer' : 'Wave transfer sent!' })
      onSuccess(sent)
    } catch (err) {
      paymentKey.answered(err)
      onRefused(err)
      Toast.show({ type: 'error', text1: paymentError(err, 'Wave transfer failed') })
    } finally { setSaving(false) }
  }

  if (!open) {
    return (
      <TouchableOpacity style={wp.trigger} onPress={() => setOpen(true)} activeOpacity={0.8}>
        <View style={wp.triggerIcon}><Zap size={20} color="#fff" /></View>
        <View style={{ flex: 1 }}>
          <Text style={wp.triggerTitle}>Send via Wave</Text>
          <Text style={wp.triggerSub}>Deliver directly to recipient's Wave mobile money account</Text>
        </View>
        <ChevronDown size={16} color="#2563EB" />
      </TouchableOpacity>
    )
  }

  return (
    <View style={wp.expanded}>
      {pinPrompt}
      <View style={wp.header}>
        <Zap size={16} color="#fff" />
        <Text style={wp.headerTitle}>Wave Mobile Money</Text>
        <TouchableOpacity onPress={() => setOpen(false)}><ChevronDown size={16} color="rgba(255,255,255,0.7)" style={{ transform: [{ rotate: '180deg' }] }} /></TouchableOpacity>
      </View>
      <View style={{ padding: 12, gap: 10 }}>
        <View style={wp.amountRow}>
          <Text style={{ fontSize: 12, color: '#6B7280' }}>They receive via Wave</Text>
          <Text style={{ fontSize: 14, fontWeight: '700', color: '#1D4ED8' }}>
            {destCountry.flag} {receivedAmt?.toLocaleString(undefined, { maximumFractionDigits: 2 }) ?? '—'} {destCountry.currency}
          </Text>
        </View>
        <TextInput style={wp.input} placeholder="+221 77 000 00 00" placeholderTextColor="#9CA3AF" keyboardType="phone-pad" value={wavePhone} onChangeText={setWavePhone} />
        <Text style={{ fontSize: 11, color: '#60A5FA' }}>Must be registered with Wave in {destCountry.name}</Text>
        <TouchableOpacity style={[wp.submitBtn, (saving || !wavePhone.trim()) && { opacity: 0.5 }]} onPress={submit} disabled={saving || !wavePhone.trim()}>
          {saving ? <Spinner size="sm" color="#fff" /> : <><Zap size={14} color="#fff" /><Text style={wp.submitBtnText}>Send via Wave</Text></>}
        </TouchableOpacity>
      </View>
    </View>
  )
}

const cp = StyleSheet.create({
  trigger:      { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14, borderRadius: 16, borderWidth: 2, borderColor: '#FCD34D', borderStyle: 'dashed', backgroundColor: '#FFFBEB' },
  triggerIcon:  { width: 40, height: 40, backgroundColor: '#F59E0B', borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  triggerTitle: { fontSize: 14, fontWeight: '700', color: '#92400E' },
  triggerSub:   { fontSize: 12, color: '#D97706', marginTop: 2 },
  expanded:     { borderRadius: 16, borderWidth: 2, borderColor: '#FCD34D', overflow: 'hidden' },
  header:       { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#F59E0B', paddingHorizontal: 14, paddingVertical: 10 },
  headerTitle:  { flex: 1, fontSize: 14, fontWeight: '700', color: '#fff' },
  amountRow:    { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#fff', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8 },
  input:        { backgroundColor: '#fff', borderWidth: 1.5, borderColor: '#E5E7EB', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10, fontSize: 14, color: '#111827' },
  agentRow:     { flexDirection: 'row', alignItems: 'flex-start', gap: 8, padding: 10, borderRadius: 12, borderWidth: 1, borderColor: '#FCD34D', backgroundColor: 'rgba(255,255,255,0.6)' },
  agentRowActive:{ borderColor: '#F59E0B', backgroundColor: '#fff' },
  radio:        { width: 14, height: 14, borderRadius: 7, borderWidth: 2, borderColor: '#D1D5DB', marginTop: 2 },
  radioActive:  { borderColor: '#F59E0B', backgroundColor: '#F59E0B' },
  submitBtn:    { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: '#F59E0B', borderRadius: 12, paddingVertical: 12 },
  submitBtnText:{ fontSize: 14, fontWeight: '700', color: '#fff' },
})

const wp = StyleSheet.create({
  trigger:      { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14, borderRadius: 16, borderWidth: 2, borderColor: '#93C5FD', borderStyle: 'dashed', backgroundColor: '#EFF6FF' },
  triggerIcon:  { width: 40, height: 40, backgroundColor: '#3B82F6', borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  triggerTitle: { fontSize: 14, fontWeight: '700', color: '#1E40AF' },
  triggerSub:   { fontSize: 12, color: '#3B82F6', marginTop: 2 },
  expanded:     { borderRadius: 16, borderWidth: 2, borderColor: '#93C5FD', overflow: 'hidden' },
  header:       { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#3B82F6', paddingHorizontal: 14, paddingVertical: 10 },
  headerTitle:  { flex: 1, fontSize: 14, fontWeight: '700', color: '#fff' },
  amountRow:    { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#fff', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8 },
  input:        { backgroundColor: '#fff', borderWidth: 1.5, borderColor: '#E5E7EB', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10, fontSize: 14, color: '#111827' },
  submitBtn:    { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: '#3B82F6', borderRadius: 12, paddingVertical: 12 },
  submitBtnText:{ fontSize: 14, fontWeight: '700', color: '#fff' },
})

const s = StyleSheet.create({
  header:        { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingBottom: 12 },
  backBtn:       { width: 36, height: 36, borderRadius: 12, backgroundColor: '#F3F4F6', alignItems: 'center', justifyContent: 'center' },
  headerTitle:   { fontSize: 18, fontWeight: '700', color: '#111827' },
  content:       { paddingHorizontal: 20, paddingBottom: 40 },
  balanceChip:   { flexDirection: 'row', justifyContent: 'space-between', backgroundColor: '#EEF2FF', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10, marginBottom: 20 },
  balanceLabel:  { fontSize: 13, color: '#6366F1', fontWeight: '500' },
  balanceValue:  { fontSize: 14, fontWeight: '700', color: '#4338CA' },
  sectionRow:    { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  sectionLabel:  { fontSize: 11, fontWeight: '700', color: '#6B7280', textTransform: 'uppercase', letterSpacing: 0.5 },
  manageLink:    { fontSize: 12, color: '#4F46E5', fontWeight: '600' },
  recipientChip: { alignItems: 'center', marginRight: 12, width: 72 },
  recipientChipActive: { opacity: 1 },
  recipientAvatar:{ width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
  recipientInitials:{ fontSize: 14, fontWeight: '700', color: '#fff' },
  recipientName: { fontSize: 11, color: '#374151', fontWeight: '500', textAlign: 'center' },
  inputLabel:    { fontSize: 14, fontWeight: '500', color: '#374151', marginBottom: 6 },
  input:         { backgroundColor: '#fff', borderWidth: 1.5, borderColor: '#E5E7EB', borderRadius: 14, paddingHorizontal: 16, paddingVertical: 13, fontSize: 15, color: '#111827', marginBottom: 4 },
  verifiedBadge: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6, marginBottom: 4 },
  verifiedText:  { fontSize: 13, color: '#16A34A', fontWeight: '500' },
  countryPicker: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#fff', borderWidth: 1.5, borderColor: '#E5E7EB', borderRadius: 14, paddingHorizontal: 16, paddingVertical: 13 },
  countryName:   { flex: 1, fontSize: 14, fontWeight: '600', color: '#111827' },
  currencyCode:  { fontSize: 13, fontWeight: '700', color: '#4F46E5' },
  pickerDropdown:{ backgroundColor: '#fff', borderRadius: 14, borderWidth: 1, borderColor: '#E5E7EB', marginTop: 4, overflow: 'hidden' },
  pickerOption:  { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingVertical: 10 },
  feeCard:       { backgroundColor: '#F9FAFB', borderRadius: 14, padding: 14, marginTop: 12 },
  feeRow:        { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4 },
  feeLabel:      { fontSize: 13, color: '#6B7280' },
  feeValue:      { fontSize: 13, fontWeight: '600', color: '#374151' },
  feeDivider:    { height: 1, backgroundColor: '#E5E7EB', marginVertical: 6 },
  rateHint:      { fontSize: 11, color: '#9CA3AF', marginTop: 4 },
  btn:           { backgroundColor: '#4F46E5', borderRadius: 14, paddingVertical: 15, alignItems: 'center', marginTop: 24, flexDirection: 'row', justifyContent: 'center', gap: 8 },
  btnDisabled:   { opacity: 0.7 },
  btnText:       { color: '#fff', fontSize: 16, fontWeight: '700' },
  // Payment method tiles
  pmRow:           { flexDirection: 'row', gap: 8, marginBottom: 4 },
  pmTile:          { flex: 1, alignItems: 'center', gap: 4, padding: 12, borderRadius: 14, borderWidth: 1.5, borderColor: '#E5E7EB', backgroundColor: '#fff' },
  pmTileActive:    { borderColor: '#4F46E5', backgroundColor: '#EEF2FF' },
  pmTileLabel:     { fontSize: 11, fontWeight: '700', color: '#9CA3AF', textAlign: 'center' },
  pmTileLabelActive:{ color: '#4F46E5' },
  pmTileSub:       { fontSize: 10, color: '#9CA3AF', textAlign: 'center' },
  pmForm:          { backgroundColor: '#fff', borderRadius: 14, borderWidth: 1.5, borderColor: '#C7D2FE', padding: 12, gap: 0, marginTop: 6 },
  pmInput:         { backgroundColor: '#F9FAFB', borderWidth: 1.5, borderColor: '#E5E7EB', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 11, fontSize: 14, color: '#111827' },
  savedPmRow:      { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, paddingHorizontal: 2, borderBottomWidth: 1, borderBottomColor: '#F3F4F6' },
  savedPmRowActive:{ backgroundColor: '#EEF2FF', borderRadius: 10, paddingHorizontal: 8, borderBottomWidth: 0, marginBottom: 2 },
  savedPmLabel:    { flex: 1, fontSize: 13, fontWeight: '500', color: '#374151' },
  pmSegmentRow:    { flexDirection: 'row', backgroundColor: '#F3F4F6', borderRadius: 10, padding: 3, gap: 3 },
  pmSegment:       { flex: 1, paddingVertical: 8, alignItems: 'center', borderRadius: 8 },
  pmSegmentActive: { backgroundColor: '#fff', shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.08, shadowRadius: 2, elevation: 1 },
  pmSegmentText:   { fontSize: 13, fontWeight: '600', color: '#9CA3AF' },
  pmSegmentTextActive:{ color: '#4F46E5' },
  // Success screen
  successContainer: { flex: 1, backgroundColor: '#F9FAFB', paddingHorizontal: 24, alignItems: 'center', paddingBottom: 40 },
  successIcon:   { width: 80, height: 80, borderRadius: 40, alignItems: 'center', justifyContent: 'center', marginBottom: 16 },
  successTitle:  { fontSize: 22, fontWeight: '700', color: '#111827', textAlign: 'center' },
  successSub:    { fontSize: 14, color: '#6B7280', textAlign: 'center', marginTop: 6, marginBottom: 20 },
  pickupBox:     { backgroundColor: '#D97706', borderRadius: 20, paddingHorizontal: 24, paddingVertical: 20, alignItems: 'center', marginBottom: 12, width: '100%' },
  pickupLabel:   { fontSize: 11, color: 'rgba(255,255,255,0.8)', fontWeight: '600', letterSpacing: 2, marginBottom: 8 },
  pickupCode:    { fontSize: 36, fontWeight: '700', color: '#fff', letterSpacing: 10, fontFamily: 'monospace' },
  resultAmountBox:{ borderRadius: 20, paddingHorizontal: 24, paddingVertical: 20, alignItems: 'center', marginBottom: 16, width: '100%' },
  resultAmountLabel:{ fontSize: 12, color: 'rgba(255,255,255,0.7)', marginBottom: 6 },
  resultAmount:  { fontSize: 36, fontWeight: '700', color: '#fff' },
  summaryCard:   { backgroundColor: '#fff', borderRadius: 20, padding: 16, width: '100%', marginBottom: 16 },
})
