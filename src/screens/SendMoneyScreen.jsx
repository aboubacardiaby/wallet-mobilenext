import { useState, useEffect, useCallback, useRef } from 'react'
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  ScrollView, KeyboardAvoidingView, Platform, Modal, Alert,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useNavigation, useRoute, useFocusEffect } from '@react-navigation/native'
import Toast from 'react-native-toast-message'
import {
  Building2, Check, Clock, Mail, Share2, Smartphone, UserPlus, Wallet, X,
} from 'lucide-react-native'
import { Haptics } from '../utils/haptics'
import { inviteFriend } from '../utils/invite'
import { shareReceipt } from '../utils/shareReceipt'
import api from '../api/client'
import { useAuth } from '../context/AuthContext'
import Spinner from '../components/Spinner'
import TransactionItem from '../components/TransactionItem'
import PinDialog from '../components/PinDialog'
import PurpleGlow from '../components/PurpleGlow'
import Avatar from '../components/Avatar'
import ScanTab from '../components/ScanTab'
import AmountPage, { Chips } from '../components/AmountPage'
import { pad } from '../components/PadPage'
import COUNTRIES from '../data/countries'
import { SUPPORT_EMAIL } from '../utils/help'
import { countryOfPhone, localPart, ownNumber, phoneError } from '../utils/phone'
import { Lip, breakLong, SIDE, ui } from '../components/ui'
import { colors } from '../theme/colors'
import { getCurrencyByCountryName } from '../data/currencies'
import { MOBILE_MONEY_READY, getWalletProvidersForCountry, getProviderById } from '../data/walletProviders'
import useDeviceCurrency from '../hooks/useDeviceCurrency'
import useRecipients from '../hooks/useRecipients'
import useWalletBalance from '../hooks/useWalletBalance'
import useTransferQuote from '../hooks/useTransferQuote'
import { waveStatus } from '../utils/waveStatus'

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

// 'wallet' only works when the recipient has a registered Kalipeh account —
// gated at selection time using the /transfer/quote `recipient_found` flag.
const DELIVERY_OPTIONS = [
  { id: 'wallet',        label: 'Kalipeh Wallet', short: 'Kalipeh', icon: Wallet,     needsAccount: true  },
  { id: 'wave',          label: 'Wave',           short: 'Wave',    icon: Smartphone, needsAccount: false },
  { id: 'mobile_wallet', label: 'Mobile Money',   short: 'Mobile',  icon: Smartphone, needsAccount: false },
  { id: 'cash',          label: 'Cash Pickup',    short: 'Cash',    icon: Building2,  needsAccount: false },
]

// Backend endpoint for sending the receipt email. Set in .env / EAS if different.
const RECEIPT_EMAIL_ENDPOINT = process.env.EXPO_PUBLIC_RECEIPT_EMAIL_ENDPOINT || 'email/send'

const DELIVERY_NAMES = { wave: 'Wave Mobile Money', cash: 'Cash Pickup', mobile_wallet: 'Mobile Money' }
const deliveryName = (id) => DELIVERY_NAMES[id] || 'Kalipeh Wallet'

const money = (n, ccy) =>
  n == null || isNaN(n) ? '—' : `${Number(n).toLocaleString(undefined, { maximumFractionDigits: 2 })} ${ccy}`

// One transfer keeps one key, however often it is tried. The server pays a wallet transfer only once per key.
const newKey = () => `send-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`

// The server writes the alert and the receipt itself from the saved transfer.
async function notifyRecipient(transactionRef) {
  try {
    await api.post('notifications/recipient-notify', { transaction_ref: transactionRef })
  } catch { /* the transfer itself succeeded */ }
}

function generatePickupCode() {
  return Math.floor(100000 + Math.random() * 900000).toString()
}

async function sendReceipt(transactionRef, senderEmail) {
  if (!senderEmail) return false
  try {
    await api.post(RECEIPT_EMAIL_ENDPOINT, { transaction_ref: transactionRef })
    return true
  } catch (err) {
    const detail = err.response?.data?.detail || err.message || 'Unknown error'
    Toast.show({ type: 'error', text1: 'Receipt email failed', text2: String(detail) })
    return false
  }
}

export default function SendMoneyScreen() {
  const navigation = useNavigation()
  const route = useRoute()
  const insets = useSafeAreaInsets()
  const { user } = useAuth()

  const [toPhone, setToPhone]               = useState(route.params?.to_phone || '')
  const [delivery, setDelivery]             = useState(route.params?.delivery || 'wallet')
  const [mobileWalletProvider, setMobileWalletProvider] = useState('')
  const [description, setDescription]       = useState('')
  const [amount, setAmount]                 = useState('')
  const [recipientName, setRecipientName]   = useState('')
  const [destCountry, setDestCountry]       = useState(DEST_COUNTRIES[16])
  const [loading, setLoading]               = useState(false)
  const [confirming, setConfirming]         = useState(false)
  const [showConfirm, setShowConfirm]       = useState(false)
  const [askPin, setAskPin]                 = useState(false)
  const [pinError, setPinError]             = useState('')
  const receiptView = useRef(null)
  const [sharing, setSharing] = useState(false)
  const [result, setResult]                 = useState(null)
  const attempt = useRef({ transfer: null, key: null })

  const deviceCcy = useDeviceCurrency()
  const { wallet, setWallet, refresh: refreshWallet } = useWalletBalance()
  const { recipients: savedRecipients, setRecipients: setSavedRecipients, refresh: refreshRecipients } = useRecipients()
  const countryCcy   = getCurrencyByCountryName(user?.country || user?.home_country)
  // The money leaves the wallet, so the wallet decides the currency. The others only fill in until it has loaded.
  const senderCcy    = wallet?.currency || countryCcy || user?.home_currency || deviceCcy || 'USD'
  const destCcy      = destCountry.currency
  // Empty when the number is complete. The recipient is only looked up then.
  const destCode     = COUNTRIES.find(c => c.dial === destCountry.dial)?.code
  const toMyself     = ownNumber(toPhone, user?.phone_number)
  const phoneProblem = toMyself || (!toPhone.trim() ? 'Enter a phone number'
    : toPhone.startsWith(destCountry.dial) ? phoneError(localPart(toPhone, destCountry), { ...destCountry, code: destCode })
      : toPhone.trim().length > 5 ? '' : 'This number is not complete')
  const phoneOk      = !phoneProblem
  const { quote, price, loading: quoteLoading, failed: priceFailed, refresh: fetchQuote } = useTransferQuote(
    phoneOk ? toPhone : '', amount, senderCcy, destCcy, delivery === 'wallet',
  )
  const sendAmt      = parseFloat(amount) || 0
  // Fee, rate and what they get all come from the server, which charges by the same rules.
  const receivedAmt   = price?.received_amount ?? null
  const receivedCcy   = price?.recv_currency || destCcy // their own wallet may be in another currency

  const autoConfirmTriggered = useRef(false)

  // Sync params whenever the screen is (re-)focused with new recipient data
  useEffect(() => {
    if (route.params?.to_phone) setToPhone(route.params.to_phone)
    if (route.params?.delivery) setDelivery(route.params.delivery)
    if (route.params?.amount != null) setAmount(route.params.amount)
    if (route.params?.country_name) {
      const match = DEST_COUNTRIES.find(c => c.name === route.params.country_name)
      if (match) setDestCountry(match)
    }
    // Reset trigger when a new autoConfirm signal arrives
    if (route.params?.autoConfirm) { autoConfirmTriggered.current = false }
  }, [route.params?.to_phone, route.params?.country_name, route.params?.delivery, route.params?.amount, route.params?.autoConfirm])

  // A saved or pasted number brings its own country, so the right currency is used.
  useEffect(() => {
    if (!toPhone.startsWith('+') || toPhone.startsWith(destCountry.dial)) return
    const match = countryOfPhone(toPhone, DEST_COUNTRIES)
    if (match) setDestCountry(match)
  }, [toPhone, destCountry])

  // Auto-open confirm sheet when navigated here from "Repeat Transfer"
  useEffect(() => {
    if (!route.params?.autoConfirm) return
    if (autoConfirmTriggered.current) return
    if (!wallet || !toPhone || !price) return
    autoConfirmTriggered.current = true
    handleContinue()
  }, [route.params?.autoConfirm, wallet, toPhone, price])

  // Keep the selected mobile wallet provider in sync with the destination country
  useEffect(() => {
    if (delivery !== 'mobile_wallet') return
    const providers = getWalletProvidersForCountry(destCountry.name)
    const selected = providers.find(p => p.id === mobileWalletProvider)
    if (!selected && providers.length) setMobileWalletProvider(providers[0].id)
  }, [destCountry, delivery, mobileWalletProvider])

  // Refresh the wallet and recipients when the screen is focused
  useFocusEffect(useCallback(() => {
    refreshWallet()
    refreshRecipients()
  }, [refreshWallet, refreshRecipients]))

  // Pull the name from a saved recipient when the phone matches one; otherwise
  // clear it so unknown numbers still require manual entry.
  useEffect(() => {
    const normalized = toPhone.replace(/[\s\-()]/g, '')
    const saved = normalized
      ? savedRecipients.find(r => r.phone_number.replace(/[\s\-()]/g, '') === normalized)
      : null
    setRecipientName(saved ? (saved.nickname || saved.full_name || '') : '')
  }, [toPhone, savedRecipients])

  // Mobile Wallet delivery only works if the recipient has a Kalipeh account.
  // Once the quote confirms they don't, bail out of 'wallet' automatically —
  // otherwise the user reaches payment before discovering the transfer can't
  // go through. Guarded per phone number so it fires once, not on every quote refresh.
  const autoSwitchedForPhone = useRef(null)
  useEffect(() => {
    if (quoteLoading || !quote) return
    if (delivery !== 'wallet' || quote.recipient_found) return
    if (autoSwitchedForPhone.current === toPhone) return
    autoSwitchedForPhone.current = toPhone
    Alert.alert(
      'Switch delivery method?',
      `${toPhone} doesn't have a Kalipeh wallet yet. Cash pickup is available now, or keep Wallet if you want to invite them later.`,
      [
        { text: 'Keep Wallet', style: 'cancel' },
        { text: 'Switch to Cash', onPress: () => setDelivery('cash') },
      ]
    )
  }, [quote, quoteLoading, delivery, toPhone])

  const selectDelivery = (id) => {
    if (id === 'wallet' && quote && !quote.recipient_found) {
      Toast.show({ type: 'error', text1: 'Recipient needs a Kalipeh wallet for this option' })
      return
    }
    if (id === 'mobile_wallet') {
      const providers = getWalletProvidersForCountry(destCountry.name)
      if (!mobileWalletProvider && providers.length) setMobileWalletProvider(providers[0].id)
    } else {
      setMobileWalletProvider('')
    }
    setDelivery(id)
  }

  const walletBalance = parseFloat(wallet?.balance || 0)
  const shortfall     = Math.max(0, parseFloat((sendAmt - walletBalance).toFixed(2)))

  const notEnough     = !!wallet && shortfall > 0

  const addMoney = () => {
    setShowConfirm(false)
    navigation.navigate('TopUp')
  }

  // "Continue to send" — validate fields then open confirmation sheet
  const handleContinue = () => {
    // Check KYC status before allowing transfer
    if (user?.kyc_status === 'under_review') {
      return Alert.alert('We are checking your ID', 'You can send money as soon as it is approved.')
    }
    if (user?.kyc_status !== 'verified') {
      Alert.alert(
        'Verify your identity first',
        'Send your ID, then you can send money.',
        [
          { text: 'Later', style: 'cancel' },
          {
            text: 'Verify now',
            onPress: () => navigation.navigate('KYC'),
          },
        ]
      )
      return
    }

    if (!toPhone.trim()) {
      Haptics.error()
      return Toast.show({ type: 'error', text1: 'Enter recipient phone' })
    }
    if (toMyself) {
      Haptics.error()
      return Toast.show({ type: 'error', text1: toMyself })
    }
    if (!amount || sendAmt <= 0) {
      Haptics.error()
      return Toast.show({ type: 'error', text1: 'Enter an amount' })
    }
    if (delivery === 'wallet' && quote && !quote.recipient_found) {
      Haptics.error()
      return Toast.show({ type: 'error', text1: 'Recipient needs a Kalipeh wallet for this option' })
    }
    if (delivery === 'mobile_wallet' && !MOBILE_MONEY_READY) {
      Haptics.error()
      return Toast.show({ type: 'info', text1: 'Mobile Money is coming soon', text2: 'Please choose another delivery method.' })
    }
    if (delivery === 'mobile_wallet' && !mobileWalletProvider) {
      Haptics.error()
      return Toast.show({ type: 'error', text1: 'Select a mobile wallet provider' })
    }
    if (!price) {
      // Nobody confirms a transfer without seeing what it costs.
      Haptics.error()
      fetchQuote()
      return Toast.show({ type: 'info', text1: 'Checking the fee', text2: 'Tap Continue again in a moment.' })
    }
    Haptics.light()
    refreshWallet()
    setShowConfirm(true)
  }

  const closePin = useCallback(() => setAskPin(false), [])

  const confirmTransfer = async (pin) => {
    setPinError('')
    setConfirming(true)
    try {
      await api.post('user/verify-pin', { pin })
    } catch (err) {
      Haptics.error()
      const detail = err.response?.data?.detail
      setPinError(typeof detail === 'string' ? detail : 'Check your internet, then try again.')
      return
    } finally {
      setConfirming(false)
    }

    await executeTransfer(pin)
  }

  // The money always comes from the wallet.
  const executeTransfer = async (pin) => {
    setConfirming(true)
    try {
      try {
        const { data: freshWallet } = await api.get('wallet/balance')
        setWallet(freshWallet)
        if (parseFloat(freshWallet.balance) < sendAmt) {
          // The review sheet now shows what is missing.
          setAskPin(false)
          return
        }
      } catch (balanceErr) {
        // The server checks the balance again, so go on.
        console.warn('Balance pre-check failed, proceeding to API:', balanceErr.message)
      }

      let responseData
      const resolvedRecipientName = quote?.recipient_name || recipientName.trim() || null

      if (delivery === 'wave') {
        const { data } = await api.post('transfer/wave', {
          pin,
          to_phone:          toPhone,
          amount:            sendAmt,
          send_currency:     senderCcy,
          recv_currency:     destCcy,
          description,
          recipient_name:    resolvedRecipientName,
        })
        responseData = data

      } else if (delivery === 'mobile_wallet') {
        const provider = getProviderById(mobileWalletProvider)
        if (!provider) throw new Error('Select a mobile wallet provider')
        const { data } = await api.post(provider.transferEndpoint, {
          pin,
          to_phone:          toPhone,
          amount:            sendAmt,
          send_currency:     senderCcy,
          recv_currency:     destCcy,
          description,
          recipient_name:    resolvedRecipientName,
          provider:          provider.id,
        })
        responseData = data

      } else if (delivery === 'cash') {
        const agentsRes = await api.get(`transfer/agents?country=${encodeURIComponent(destCountry.name)}`)
        const agents = agentsRes.data?.agents || []
        if (!agents.length) throw new Error(`No cash pickup agents available in ${destCountry.name}`)
        const pickupCode = generatePickupCode()
        const { data } = await api.post('transfer/cash-pickup', {
          pin,
          to_phone:          toPhone,
          recipient_name:    resolvedRecipientName || toPhone,
          amount:            sendAmt,
          send_currency:     senderCcy,
          recv_currency:     destCcy,
          agent_id:          agents[0].id,
          description,
          pickup_code:       pickupCode,
        })
        responseData = { ...(data || {}), pickup_code: data?.pickup_code || pickupCode }

      } else {
        // Only when the money goes to the person who asked for it.
        const requestId = toPhone === route.params?.to_phone ? route.params?.request_id : undefined
        const transfer = [toPhone, sendAmt, senderCcy, description, requestId].join('|')
        if (attempt.current.transfer !== transfer) attempt.current = { transfer, key: newKey() }
        const { data } = await api.post('transfer/send', {
          pin,
          to_phone:          toPhone,
          amount:            sendAmt,
          send_currency:     senderCcy,
          recv_currency:     destCcy,
          description,
          request_id:        requestId,
        }, { headers: { 'Idempotency-Key': attempt.current.key } })
        attempt.current = { transfer: null, key: null }
        if (requestId) navigation.setParams({ request_id: undefined })
        responseData = data
      }

      if (!responseData) return

      const resolvedName =
        quote?.recipient_name ||
        recipientName.trim() ||
        responseData?.recipient_name ||
        null
      const enriched = {
        ...(responseData || {}),
        recipient_name: resolvedName,
      }

      setAskPin(false)
      setShowConfirm(false)
      Haptics.success()
      notifyRecipient(enriched.transaction_ref)
      const receiptSent = await sendReceipt(enriched.transaction_ref, user?.email)
      setResult({ ...enriched, sent_at: new Date().toISOString(), receiptEmailSent: receiptSent })

    } catch (err) {
      Haptics.error()
      if (err.request && !err.response) {
        // The transfer may have gone through: only the answer is missing.
        Alert.alert('No answer yet', delivery === 'wallet'
          ? 'Check your internet, then tap Send again. Your money will only be sent once.'
          : 'Your money may already be on its way. Look in History before you send again.')
        return
      }
      const msg =
        err.response?.data?.detail ||
        err.response?.data?.message ||
        err.response?.data?.error ||
        (typeof err.response?.data === 'string' ? err.response.data : null) ||
        err.message ||
        'Transfer failed. Please try again.'
      setAskPin(false)
      // Alert renders above the modal so the user always sees the error
      Alert.alert('Transfer failed', String(msg))
    } finally {
      setConfirming(false)
    }
  }

  // Wave may still be working on it, so ask until it is done. After two minutes History takes over.
  const waitingRef = result?.status === 'pending' ? result.transaction_ref : null
  useEffect(() => {
    if (!waitingRef) return
    let tries = 0
    const timer = setInterval(async () => {
      if (++tries >= 24) clearInterval(timer)
      const answer = await waveStatus(waitingRef)
      if (!answer || answer.status === 'pending') return
      clearInterval(timer)
      setResult(r => (r?.transaction_ref === waitingRef ? { ...r, status: answer.status } : r))
    }, 5000)
    return () => clearInterval(timer)
  }, [waitingRef])

  const share = async () => {
    setSharing(true)
    try {
      await shareReceipt(receiptView.current)
    } catch {
      Toast.show({ type: 'error', text1: 'Could not share the receipt. Please try again.' })
    } finally {
      setSharing(false)
    }
  }

  // ── Receipt ───────────────────────────────────────────────────────────────────
  if (result) {
    const sentDate = result.sent_at
      ? new Date(result.sent_at).toLocaleString('en', {
          month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit',
        })
      : ''
    const refNumber = result.transaction_ref || `TXN${Date.now()}`
    const recipientDisplayName = result.recipient_name && result.recipient_name !== toPhone
      ? result.recipient_name : null
    const converted = result.recv_currency !== result.send_currency
    const waiting = result.status === 'pending'
    const failed = result.status === 'failed'
    const StatusIcon = waiting ? Clock : failed ? X : Check

    return (
      <ScrollView style={s.page} contentContainerStyle={s.receiptContent} showsVerticalScrollIndicator={false}>
        {/* Everything in here is the picture that is shared. */}
        <View ref={receiptView} collapsable={false} style={s.receipt}>
          <View style={[s.receiptHeader, { paddingTop: insets.top + 32 }]}>
            <PurpleGlow />
            <View style={[s.receiptCheck, waiting && { backgroundColor: colors.warn }, failed && { backgroundColor: colors.bad }]}>
              <StatusIcon size={30} color={colors.onDark} strokeWidth={3} />
            </View>
            <Text style={s.receiptTitle}>{waiting ? 'On its way' : failed ? 'Transfer failed' : 'Transfer successful'}</Text>
            <Text style={s.receiptAmount} numberOfLines={1} adjustsFontSizeToFit>
              {money(result.send_amount, result.send_currency)}
            </Text>
            <Text style={s.receiptTo}>to {recipientDisplayName || toPhone}</Text>
            {(waiting || failed) && (
              <Text style={s.receiptNote}>
                {waiting
                  ? 'Wave has not confirmed it yet. Do not send it again. You can leave this page and follow it in History.'
                  : 'Wave could not pay it. The money is back in your wallet.'}
              </Text>
            )}
            <View style={s.receiptLip}><Lip /></View>
          </View>

          <View style={[s.column, s.receiptBody]}>
            {result.pickup_code && (
              <View style={[s.card, s.pickup]}>
                <Text style={s.pickupLabel}>Pickup code</Text>
                <Text style={s.pickupCode} selectable>{result.pickup_code}</Text>
                <Text style={s.hint}>Show this code to the pickup agent.</Text>
              </View>
            )}

            <View style={s.card}>
              <Row label="Recipient gets" value={money(result.received_amount, result.recv_currency)} strong first />
              <Row label="Transfer fee" value={money(result.fee, result.send_currency)} />
              {converted && (
                <Row label="Exchange rate" value={`1 ${result.send_currency} = ${result.exchange_rate?.toFixed(4)} ${result.recv_currency}`} />
              )}
              <Row label="Total charged" value={money(result.send_amount, result.send_currency)} />
            </View>

            <View style={s.card}>
              <Row label="From" value={user?.full_name || 'You'} first />
              <Row label="To" value={recipientDisplayName || toPhone} sub={recipientDisplayName && toPhone} />
              <Row label="Country" value={destCountry.name} />
              <Row label="Delivery" value={deliveryName(delivery)} />
              <Row label="Date" value={sentDate} />
              <Row label="Reference" value={refNumber.slice(0, 20)} />
            </View>
          </View>
        </View>

        <TouchableOpacity
          style={[ui.backBtn, s.receiptShare, { top: insets.top + 12 }]}
          onPress={share}
          disabled={sharing}
          activeOpacity={0.7}
          accessibilityRole="button"
          accessibilityLabel="Share receipt"
        >
          {sharing ? <Spinner size="sm" color={colors.onDark} /> : <Share2 size={20} color={colors.onDark} />}
        </TouchableOpacity>

        <View style={[s.column, s.receiptBody]}>
          {user?.email && (
            <View style={s.emailRow}>
              <Mail size={16} color={result.receiptEmailSent ? colors.textSoft : colors.bad} />
              <Text style={[s.emailText, !result.receiptEmailSent && { color: colors.bad }]}>
                {result.receiptEmailSent ? `Receipt emailed to ${user.email}` : 'Receipt email failed.'}
              </Text>
              {!result.receiptEmailSent && (
                <TouchableOpacity
                  hitSlop={12}
                  accessibilityRole="button"
                  onPress={async () => {
                    const ok = await sendReceipt(result.transaction_ref, user.email)
                    setResult({ ...result, receiptEmailSent: ok })
                  }}
                  activeOpacity={0.7}
                >
                  <Text style={s.link}>Resend</Text>
                </TouchableOpacity>
              )}
            </View>
          )}

          <TouchableOpacity
            style={s.primaryBtn}
            onPress={() => navigation.navigate('Main', { screen: 'Dashboard' })}
            activeOpacity={0.85}
            accessibilityRole="button"
          >
            <Text style={s.primaryBtnText}>Done</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={s.secondaryBtn}
            onPress={() => {
              setResult(null)
              setAmount('')
              setToPhone('')
              setDescription('')
            }}
            activeOpacity={0.7}
            accessibilityRole="button"
          >
            <Text style={s.secondaryBtnText}>Send another</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={s.textBtn}
            onPress={() => navigation.navigate('Main', { screen: 'Transactions' })}
            activeOpacity={0.7}
            accessibilityRole="button"
          >
            <Text style={s.link}>View all transactions</Text>
          </TouchableOpacity>

          <Text style={s.footer}>Questions? Contact {SUPPORT_EMAIL}</Text>
        </View>
      </ScrollView>
    )
  }

  // ── Main screen ───────────────────────────────────────────────────────────────
  const providers = getWalletProvidersForCountry(destCountry.name)
  const rateText = `1 ${senderCcy} = ${price ? Number(price.exchange_rate).toFixed(4) : '—'} ${receivedCcy}`
  const priceText = price ? `Fee ${money(price.fee, senderCcy)} · They get ${money(receivedAmt, receivedCcy)}`
    : priceFailed ? 'Could not get the fee. Check your internet.' : 'Checking the fee…'

  const newPerson = !quoteLoading && phoneOk && quote && !quote.recipient_found
  // The server already named the person when their QR code was scanned.
  const scannedName = toPhone === route.params?.to_phone ? route.params?.to_name : ''
  const status = !phoneOk ? ''
    : quote?.recipient_found && !quoteLoading ? `✓ ${quote.recipient_name} · Verified`
      : newPerson ? 'No Kalipeh account yet'
        : scannedName ? `✓ ${scannedName}`
          : quoteLoading ? 'Checking…' : ''

  return (
    <View style={s.page}>
      <AmountPage
        title="Send money"
        right={(
          <TouchableOpacity style={s.inviteBtn} onPress={inviteFriend} activeOpacity={0.7} accessibilityRole="button">
            <Text style={s.inviteBtnText}>Invite friends</Text>
          </TouchableOpacity>
        )}
        amount={amount}
        onChange={setAmount}
        currency={senderCcy}
        hint={sendAmt > 0 ? priceText : 'You see the fee before you send'}
        balance={wallet ? `Wallet • ${money(wallet.balance, wallet.currency || senderCcy)}` : 'Wallet'}
        who={{
          label: 'Send to',
          status,
          problem: toMyself,
          phone: toPhone,
          onPhone: setToPhone,
          country: destCountry,
          onCountry: setDestCountry,
          countries: DEST_COUNTRIES,
          people: savedRecipients,
          check: () => phoneProblem,
          right: (
            <TouchableOpacity
              style={s.iconBtn}
              onPress={() => navigation.navigate('Recipients')}
              activeOpacity={0.7}
              accessibilityRole="button"
              accessibilityLabel="Saved recipients"
            >
              <UserPlus size={20} color={colors.onDark} />
            </TouchableOpacity>
          ),
        }}
        note={description}
        onNote={setDescription}
        busy={loading}
        onNext={handleContinue}
        onBack={() => (navigation.canGoBack() ? navigation.goBack() : navigation.navigate('Main'))}
      >
        {newPerson && (
          <View style={[pad.box, s.nameBox]}>
            <TextInput
              style={[pad.text, s.nameText]}
              placeholder="Recipient full name"
              placeholderTextColor={colors.onDarkSoft}
              selectionColor={colors.onDark}
              accessibilityLabel="Recipient full name"
              value={recipientName}
              onChangeText={setRecipientName}
              autoCorrect={false}
            />
          </View>
        )}
        <View style={s.how}>
          <Text style={s.howLabel}>How they get it</Text>
          <View style={s.ways}>
            {DELIVERY_OPTIONS.map(({ id, label, short, icon: Icon, needsAccount }) => {
              const on = delivery === id
              const soon = id === 'mobile_wallet' && !MOBILE_MONEY_READY
              return (
                <TouchableOpacity
                  key={id}
                  style={[s.way, on && s.wayOn, (soon || (needsAccount && newPerson)) && s.wayDim]}
                  onPress={() => selectDelivery(id)}
                  activeOpacity={0.7}
                  accessibilityRole="button"
                  accessibilityLabel={soon ? `${label}, coming soon` : label}
                  accessibilityState={{ selected: on }}
                >
                  <Icon size={18} color={on ? colors.primary : colors.onDark} />
                  <Text style={[s.wayText, on && s.wayTextOn]} numberOfLines={1}>{short}</Text>
                </TouchableOpacity>
              )
            })}
          </View>
          {delivery === 'mobile_wallet' && (providers.length
            ? <Chips items={providers.map(p => ({ id: p.id, label: p.name }))} value={mobileWalletProvider} onPick={setMobileWalletProvider} />
            : <Text style={s.howNone}>No mobile money providers available in {destCountry.name}</Text>)}
        </View>
      </AmountPage>

      {/* ── Review sheet ── */}
      <Modal
        visible={showConfirm}
        animationType="slide"
        transparent
        onRequestClose={() => { if (confirming) return; askPin ? setAskPin(false) : setShowConfirm(false) }}
      >
        <KeyboardAvoidingView style={s.overlay} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <View style={[s.sheet, { paddingBottom: insets.bottom + 20 }]}>
            <SheetHeader title="Review transfer" onClose={() => setShowConfirm(false)} />

            <ScrollView style={s.sheetScroll} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
              <View style={s.hero}>
                <Text style={s.hint}>You send</Text>
                <Text style={s.heroAmount} numberOfLines={1} adjustsFontSizeToFit>{money(sendAmt, senderCcy)}</Text>
              </View>

              <View style={s.card}>
                <Row label="To" value={quote?.recipient_name || recipientName.trim() || toPhone} sub={`${toPhone} · ${destCountry.name}`} first />
                <Row label="Delivery" value={deliveryName(delivery)} sub={delivery === 'wallet' ? 'Under a minute' : null} />
                <Row label="Transfer fee" value={money(price?.fee, senderCcy)} />
                {senderCcy !== receivedCcy && <Row label="Exchange rate" value={rateText} />}
                <Row label="They get" value={money(receivedAmt, receivedCcy)} strong />
                <Row label="Total charged" value={money(sendAmt, senderCcy)} strong />
              </View>

              <Text style={s.fieldLabel}>From your wallet</Text>
              <View style={[s.option, notEnough && s.optionShort]}>
                <View style={s.badge}><Wallet size={18} color={colors.primary} /></View>
                <View style={s.flex}>
                  <Text style={s.optionTitle}>{wallet ? money(wallet.balance, senderCcy) : 'Wallet'}</Text>
                  <Text style={[s.hint, notEnough && { color: colors.bad }]}>
                    {notEnough ? `Not enough. You need ${money(shortfall, senderCcy)} more.` : 'Your balance'}
                  </Text>
                </View>
              </View>

              <Text style={s.smallPrint}>
                Recipient may receive less due to provider fees or foreign taxes. Please be sure you know your recipient.
                Fraudulent transactions may result in the loss of your money with no recourse. To report fraud call 701-515-4355.
              </Text>
            </ScrollView>

            {notEnough
              ? (
                <TouchableOpacity style={[s.primaryBtn, s.sheetBtn]} onPress={addMoney} activeOpacity={0.85} accessibilityRole="button">
                  <Text style={s.primaryBtnText}>Add money</Text>
                </TouchableOpacity>
              )
              : (
                <TouchableOpacity
                  style={[s.primaryBtn, s.sheetBtn]}
                  onPress={() => { setPinError(''); setAskPin(true) }}
                  activeOpacity={0.85}
                  accessibilityRole="button"
                >
                  <Text style={s.primaryBtnText}>Send {money(sendAmt, senderCcy)}</Text>
                </TouchableOpacity>
              )}
          </View>
        </KeyboardAvoidingView>
        <PinDialog
          visible={askPin}
          sub={`To send ${money(sendAmt, senderCcy)} to ${quote?.recipient_name || recipientName.trim() || toPhone}`}
          action="Send"
          error={pinError}
          busy={confirming}
          onConfirm={confirmTransfer}
          onClose={closePin}
        />
      </Modal>
    </View>
  )
}

function SheetHeader({ title, onClose }) {
  return (
    <View style={s.sheetHeader}>
      <Text style={s.sheetTitle}>{title}</Text>
      <TouchableOpacity style={s.iconBtn} onPress={onClose} activeOpacity={0.7} accessibilityRole="button" accessibilityLabel="Close">
        <X size={22} color={colors.text} />
      </TouchableOpacity>
    </View>
  )
}

function Row({ label, value, sub, strong, first, color }) {
  return (
    <View style={[s.row, !first && s.line]}>
      <Text style={s.rowLabel}>{label}</Text>
      <View style={s.rowRight}>
        <Text style={[s.rowValue, strong && s.rowStrong, color && { color }]}>{value}</Text>
        {sub ? <Text style={s.rowSub}>{sub}</Text> : null}
      </View>
    </View>
  )
}

const s = StyleSheet.create({
  flex:        { flex: 1, minWidth: 0 },
  page:        { flex: 1, backgroundColor: colors.page },
  column:      { width: '100%', maxWidth: 480, alignSelf: 'center', paddingHorizontal: SIDE },
  hint:        { fontSize: 13, color: colors.textSoft },
  link:        { fontSize: 14, fontWeight: '600', color: colors.primary },
  iconBtn:     { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },

  // ── Header ───────────────────────────────────────────────────────────────────
  nameBox:     { height: 48, marginTop: 8 },
  nameText:    { fontSize: 16, fontWeight: '400' },
  how:         { width: '100%', marginTop: 12, gap: 8 },
  ways:        { flexDirection: 'row', gap: 8 },
  way:         { flex: 1, minWidth: 0, height: 56, alignItems: 'center', justifyContent: 'center', gap: 4, borderRadius: 16, backgroundColor: colors.glass },
  wayOn:       { backgroundColor: colors.card },
  wayDim:      { opacity: 0.55 },
  wayText:     { fontSize: 13, fontWeight: '600', color: colors.onDark },
  wayTextOn:   { color: colors.primary },
  howLabel:    { fontSize: 14, fontWeight: '600', color: colors.onDark },
  howNone:     { fontSize: 14, color: colors.onDarkSoft },
  inviteBtn:     { height: 44, justifyContent: 'center' },
  inviteBtnText: { fontSize: 14, fontWeight: '600', color: colors.onDarkSoft },

  // ── Cards and rows ───────────────────────────────────────────────────────────
  card:         { paddingVertical: 6 },
  line:         { borderTopWidth: 1, borderTopColor: colors.line },
  row:          { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16, paddingVertical: 12 },
  rowLabel:     { fontSize: 14, lineHeight: 20, color: colors.textSoft },
  rowRight:     { flex: 1, minWidth: 0, alignItems: 'flex-end' },
  rowValue:     { fontSize: 14, lineHeight: 20, fontWeight: '600', color: colors.text, textAlign: 'right', fontVariant: ['tabular-nums'], ...breakLong },
  rowStrong:    { fontSize: 16, fontWeight: '700' },
  rowSub:       { fontSize: 13, color: colors.textSoft, marginTop: 2, textAlign: 'right' },

  // ── Labels ───────────────────────────────────────────────────────────────────
  fieldLabel:   { fontSize: 14, fontWeight: '600', color: colors.text, marginTop: 20, marginBottom: 8 },

  // ── Buttons ──────────────────────────────────────────────────────────────────
  primaryBtn:       { minHeight: 52, marginTop: 24, borderRadius: 26, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  primaryBtnText:   { fontSize: 16, fontWeight: '600', color: colors.onDark },
  secondaryBtn:     { minHeight: 52, borderRadius: 26, backgroundColor: colors.tint, alignItems: 'center', justifyContent: 'center' },
  secondaryBtnText: { fontSize: 16, fontWeight: '600', color: colors.text },
  textBtn:          { minHeight: 48, alignItems: 'center', justifyContent: 'center' },

  // ── Sheets ───────────────────────────────────────────────────────────────────
  overlay:          { flex: 1, justifyContent: 'flex-end', backgroundColor: colors.overlay },
  sheet:            { width: '100%', maxWidth: 480, alignSelf: 'center', maxHeight: '94%', backgroundColor: colors.page, borderTopLeftRadius: 24, borderTopRightRadius: 24, overflow: 'hidden' },
  sheetHeader:      { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingLeft: SIDE, paddingRight: 4, paddingTop: 10, paddingBottom: 4 },
  sheetTitle:       { flex: 1, fontSize: 18, fontWeight: '700', color: colors.text },
  sheetScroll:      { flexGrow: 0, flexShrink: 1, paddingHorizontal: SIDE },
  sheetBtn:         { marginHorizontal: SIDE, marginTop: 12 },
  hero:             { paddingTop: 4, paddingBottom: 16 },
  heroAmount:       { fontSize: 32, lineHeight: 42, fontWeight: '700', color: colors.text, letterSpacing: -0.5, fontVariant: ['tabular-nums'] },
  smallPrint:       { fontSize: 13, lineHeight: 17, color: colors.textSoft, marginTop: 12, marginBottom: 12 },

  option:       { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 18, borderWidth: 1.5, borderColor: colors.tint, backgroundColor: colors.tint },
  optionShort:  { borderColor: colors.bad },
  optionTitle:  { fontSize: 15, fontWeight: '600', color: colors.text },
  badge:        { width: 44, height: 32, borderRadius: 8, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },

  // ── Receipt ──────────────────────────────────────────────────────────────────
  receiptContent: { paddingBottom: 32, gap: 12 },
  receipt:        { gap: 20, paddingBottom: 8, backgroundColor: colors.page },
  receiptShare:   { position: 'absolute', right: SIDE },
  receiptBody:    { gap: 12 },
  receiptHeader:  { alignItems: 'center', overflow: 'hidden', backgroundColor: colors.deep },
  receiptCheck:   { width: 56, height: 56, borderRadius: 28, backgroundColor: colors.good, alignItems: 'center', justifyContent: 'center', marginBottom: 14 },
  receiptTitle:   { fontSize: 15, color: colors.onDarkSoft },
  receiptAmount:  { paddingHorizontal: 20, fontSize: 34, lineHeight: 46, fontWeight: '700', color: colors.onDark, letterSpacing: -0.5, fontVariant: ['tabular-nums'] },
  receiptLip: { alignSelf: 'stretch' },
  receiptTo:      { paddingHorizontal: 20, fontSize: 15, color: colors.onDark, textAlign: 'center' },
  receiptNote:      { maxWidth: 320, marginTop: 12, paddingHorizontal: 20, fontSize: 14, lineHeight: 20, color: colors.onDarkSoft, textAlign: 'center' },
  pickup:         { alignItems: 'center', paddingVertical: 18, borderColor: colors.primary, borderWidth: 1.5 },
  pickupLabel:    { fontSize: 14, fontWeight: '600', color: colors.text },
  pickupCode:     { fontSize: 36, lineHeight: 48, fontWeight: '700', letterSpacing: 6, color: colors.primary, fontVariant: ['tabular-nums'] },
  emailRow:       { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: 8 },
  emailText:      { flexShrink: 1, fontSize: 13, color: colors.textSoft },
  footer:         { fontSize: 13, color: colors.textSoft, textAlign: 'center' },
})
