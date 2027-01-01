import { useState, useEffect, useCallback, useRef } from 'react'
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  ScrollView, KeyboardAvoidingView, Platform, Modal, Alert, Switch, BackHandler,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useNavigation, useRoute, useFocusEffect } from '@react-navigation/native'
import { CardField, useStripe } from '@stripe/stripe-react-native'
import Toast from 'react-native-toast-message'
import {
  ArrowLeft, ArrowLeftRight, Building2, Check, CheckCircle, ChevronDown, ChevronRight, ChevronUp,
  CreditCard, Home, Mail, Plus, Shield, Smartphone, Trash2, TrendingUp, UserPlus, Wallet, X,
} from 'lucide-react-native'
import { Haptics } from '../utils/haptics'
import { inviteFriend } from '../utils/invite'
import { pressKey } from '../utils/amountKeys'
import api from '../api/client'
import { useAuth } from '../context/AuthContext'
import Spinner from '../components/Spinner'
import TransactionItem from '../components/TransactionItem'
import PurpleGlow from '../components/PurpleGlow'
import Avatar from '../components/Avatar'
import ScanTab from '../components/ScanTab'
import Keypad from '../components/Keypad'
import { Lip } from '../components/ui'
import { colors } from '../theme/colors'
import { getCurrencyByCountryName } from '../data/currencies'
import { MOBILE_MONEY_READY, getWalletProvidersForCountry, getProviderById } from '../data/walletProviders'
import useDeviceCurrency from '../hooks/useDeviceCurrency'
import usePaymentMethods from '../hooks/usePaymentMethods'
import useRecipients from '../hooks/useRecipients'
import useWalletBalance from '../hooks/useWalletBalance'
import useTransferQuote from '../hooks/useTransferQuote'

// CardField's `cardStyle` prop is native-only config, not RN's `style` — it
// must be a plain object; StyleSheet.create() refs resolve only for `style`.
const CARD_FIELD_STYLE = {
  backgroundColor: colors.card,
  borderWidth: 1.5,
  borderColor: colors.line,
  borderRadius: 16,
  fontSize: 16,
  textColor: colors.text,
  placeholderColor: colors.textSoft,
}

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
  { id: 'wallet',        label: 'Kalipeh Wallet', icon: Wallet,     needsAccount: true  },
  { id: 'wave',          label: 'Wave',           icon: Smartphone, needsAccount: false },
  { id: 'mobile_wallet', label: 'Mobile Money',   icon: Smartphone, needsAccount: false },
  { id: 'cash',          label: 'Cash Pickup',    icon: Building2,  needsAccount: false },
]

// Hard-coded fee rate remains until Phase 3 (backend-driven quote)

const FEE_RATE = 0.015

// Stripe CardField crashes if the publishable key is not configured.
const STRIPE_PK = process.env.EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY

// Backend endpoint for sending the receipt email. Set in .env / EAS if different.
const RECEIPT_EMAIL_ENDPOINT = process.env.EXPO_PUBLIC_RECEIPT_EMAIL_ENDPOINT || 'email/send'

const BRAND_LOGO = {
  visa:       { text: 'VISA', bg: '#1D4ED8', fg: '#fff' },
  mastercard: { text: 'MC',   bg: '#DC2626', fg: '#fff' },
  amex:       { text: 'AMEX', bg: '#2563EB', fg: '#fff' },
  discover:   { text: 'DISC', bg: '#EA580C', fg: '#fff' },
}

function mapStripeBrand(brand) {
  const k = (brand || '').toLowerCase()
  if (k.includes('visa')) return 'visa'
  if (k.includes('master')) return 'mastercard'
  if (k.includes('american') || k === 'amex') return 'amex'
  if (k.includes('discover')) return 'discover'
  return 'unknown'
}

const TYPE_BADGE = {
  paypal:       { text: 'PP', bg: '#003087', fg: '#fff' },
  apple_pay:    { text: 'Pay', bg: '#000',    fg: '#fff' },
  google_pay:   { text: 'G',  bg: '#4285F4', fg: '#fff' },
}

const NAV_TABS = [
  { label: 'Home',     icon: Home,           screen: 'Dashboard' },
  { label: 'History',  icon: ArrowLeftRight, screen: 'Transactions' },
  { screen: 'QR' }, // the round button in the middle
  { label: 'Exchange', icon: TrendingUp,     screen: 'Exchange' },
  { label: 'Profile',  icon: Avatar,         screen: 'Profile' },
]

const DELIVERY_NAMES = { wave: 'Wave Mobile Money', cash: 'Cash Pickup', mobile_wallet: 'Mobile Money' }
const deliveryName = (id) => DELIVERY_NAMES[id] || 'Kalipeh Wallet'

const money = (n, ccy) =>
  n == null || isNaN(n) ? '—' : `${Number(n).toLocaleString(undefined, { maximumFractionDigits: 2 })} ${ccy}`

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
  const { createPaymentMethod } = useStripe()

  // First the amount on its own page, then who gets it and how.
  const [step, setStep]                     = useState(route.params?.autoConfirm ? 'details' : 'amount')
  const [toPhone, setToPhone]               = useState(route.params?.to_phone || '')
  const [delivery, setDelivery]             = useState(route.params?.delivery || 'wallet')
  const [mobileWalletProvider, setMobileWalletProvider] = useState('')
  const [description, setDescription]       = useState('')
  const [amount, setAmount]                 = useState('')
  const [recipientName, setRecipientName]   = useState('')
  const [touchedPhone, setTouchedPhone]     = useState(false)
  const [destCountry, setDestCountry]       = useState(DEST_COUNTRIES[16])
  const [showCountryPicker, setShowCountryPicker] = useState(false)
  const [liveRate, setLiveRate]             = useState(null)
  const [rateLoading, setRateLoading]       = useState(false)
  const [loading, setLoading]               = useState(false)
  const [confirming, setConfirming]         = useState(false)
  const [showConfirm, setShowConfirm]       = useState(false)
  const [focused, setFocused]               = useState(null) // which field has the cursor
  const [pin, setPin]                       = useState('')
  const [result, setResult]                 = useState(null)
  const [selectedPayMethod, setSelectedPayMethod] = useState(null) // null = wallet
  const [paymentChosen, setPaymentChosen]         = useState(false)
  const [showPayPicker, setShowPayPicker]         = useState(false)
  const [showInsufficientModal, setShowInsufficientModal] = useState(false)
  const [showCardEntry, setShowCardEntry]         = useState(false)
  const [cardDetails, setCardDetails]             = useState(null)
  const [cardHolderName, setCardHolderName]       = useState('')
  const [saveCard, setSaveCard]                   = useState(true)

  const deviceCcy = useDeviceCurrency()
  const { wallet, setWallet, transactions, setTransactions, refresh: refreshWallet } = useWalletBalance()
  const { paymentMethods, setPaymentMethods, refresh: refreshPaymentMethods } = usePaymentMethods()
  const { recipients: savedRecipients, setRecipients: setSavedRecipients, refresh: refreshRecipients } = useRecipients()
  const countryCcy   = getCurrencyByCountryName(user?.country || user?.home_country)
  const senderCcy    = countryCcy || user?.home_currency || deviceCcy || wallet?.currency || 'USD'
  const destCcy      = destCountry.currency
  const { quote, loading: quoteLoading, refresh: fetchQuote } = useTransferQuote(toPhone, amount, senderCcy, destCcy)
  const sendAmt      = parseFloat(amount) || 0
  const fee          = parseFloat((sendAmt * FEE_RATE).toFixed(2))
  const netAmt       = parseFloat((sendAmt - fee).toFixed(2))
  const effectiveRate = (quote?.recipient_found ? quote.exchange_rate : liveRate) ?? liveRate
  const receivedAmt  = effectiveRate && netAmt > 0
    ? parseFloat((netAmt * effectiveRate).toFixed(2))
    : null
  const isValid    = toPhone.trim().length > 5 && sendAmt > 0
  const savedCards = paymentMethods.filter(m => m.type === 'card')
  const savedACH   = paymentMethods.filter(m => m.type === 'ach' || m.type === 'bank_transfer')
  const savedMobileWallets = paymentMethods.filter(m => getProviderById(m.type))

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
    if (route.params?.autoConfirm) { autoConfirmTriggered.current = false; setStep('details') }
  }, [route.params?.to_phone, route.params?.country_name, route.params?.delivery, route.params?.amount, route.params?.autoConfirm])

  // Auto-open confirm sheet when navigated here from "Repeat Transfer"
  useEffect(() => {
    if (!route.params?.autoConfirm) return
    if (autoConfirmTriggered.current) return
    if (!wallet || !toPhone || parseFloat(amount) <= 0) return
    autoConfirmTriggered.current = true
    handleContinue()
  }, [route.params?.autoConfirm, wallet, toPhone, amount])

  useEffect(() => {
    if (!senderCcy || !destCcy) return
    if (senderCcy === destCcy) { setLiveRate(1.0); return }
    setRateLoading(true)
    api.get(`exchange/convert?from=${senderCcy}&to=${destCcy}&amount=1`)
      .then(({ data }) => setLiveRate(data.rate))
      .catch(() => setLiveRate(null))
      .finally(() => setRateLoading(false))
  }, [senderCcy, destCcy])

  // Keep the selected mobile wallet provider in sync with the destination country
  useEffect(() => {
    if (delivery !== 'mobile_wallet') return
    const providers = getWalletProvidersForCountry(destCountry.name)
    const selected = providers.find(p => p.id === mobileWalletProvider)
    if (!selected && providers.length) setMobileWalletProvider(providers[0].id)
  }, [destCountry, delivery, mobileWalletProvider])

  // Quote may also carry a known exchange rate
  useEffect(() => {
    if (quote?.recipient_found && quote?.exchange_rate) setLiveRate(quote.exchange_rate)
  }, [quote])

  // The phone's own back button returns to the amount first, like the arrow does.
  useFocusEffect(useCallback(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (step !== 'details' || result) return false
      setStep('amount')
      return true
    })
    return () => sub.remove()
  }, [step, result]))

  // Refresh payment methods and recipients when the screen is focused
  useFocusEffect(useCallback(() => {
    refreshPaymentMethods()
    refreshRecipients()
  }, [refreshPaymentMethods, refreshRecipients]))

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

  // Phase 1: verify wallet has enough — throws typed error on shortfall
  // Insufficient-balance modal chose a card — select it and stay on confirm sheet
  const selectMethodAndConfirm = (method) => {
    setSelectedPayMethod(method)
    setPaymentChosen(true)
    setShowInsufficientModal(false)
  }

  const goAddPaymentMethod = () => {
    setShowPayPicker(false)
    setShowConfirm(false)
    navigation.navigate('PaymentMethods')
  }

  // Show card entry modal for adding a new card during payment
  const showAddCardDuringPayment = () => {
    if (!STRIPE_PK) {
      Toast.show({ type: 'error', text1: 'Card payments are not configured in this build' })
      return
    }
    setShowPayPicker(false)
    setShowCardEntry(true)
  }

  // Delete a saved payment method
  const deletePaymentMethod = (method) => {
    Alert.alert(
      'Delete Payment Method',
      `Are you sure you want to delete ${method.label || 'this payment method'}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await api.delete(`/payment-methods/${method.id}`)
              // Refresh payment methods list
              const { data } = await api.get('payment-methods')
              setPaymentMethods(data.payment_methods || [])
              // Clear selection if deleted method was selected
              if (selectedPayMethod?.id === method.id) {
                setSelectedPayMethod(null)
                setPaymentChosen(false)
              }
              Toast.show({ type: 'success', text1: 'Payment method deleted' })
            } catch (err) {
              const msg = err.response?.data?.detail || err.message || 'Failed to delete'
              Toast.show({ type: 'error', text1: 'Delete failed', text2: msg })
            }
          },
        },
      ]
    )
  }

  // "Continue to send" — validate fields then open confirmation sheet
  const handleContinue = () => {
    // Check KYC status before allowing transfer
    if (user?.kyc_status !== 'verified') {
      Alert.alert(
        'KYC Required',
        'You need to complete identity verification before sending money.',
        [
          { text: 'Later', style: 'cancel' },
          {
            text: 'Verify Now',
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
    // Reset payment selection so user must choose on confirm sheet
    Haptics.light()
    setSelectedPayMethod(null)
    setPaymentChosen(false)
    setPin('')
    setShowConfirm(true)
  }

  // "Confirm transfer" — routes to the correct backend endpoint per delivery method
  const confirmTransfer = async () => {
    console.log('[CONFIRM] selectedPayMethod:', JSON.stringify(selectedPayMethod))
    console.log('[CONFIRM] paymentChosen:', paymentChosen)

    // Check the PIN first, so a card is never charged for a transfer that will be refused.
    setConfirming(true)
    try {
      await api.post('user/verify-pin', { pin })
    } catch (err) {
      Haptics.error()
      setPin('')
      const detail = err.response?.data?.detail
      Alert.alert('PIN not accepted', typeof detail === 'string' ? detail : 'Check your PIN and connection, then try again.')
      return
    } finally {
      setConfirming(false)
    }

    // If card payment method is selected but no ID (new card), show card entry modal
    if (selectedPayMethod?.type === 'card' && !selectedPayMethod?.id) {
      if (!STRIPE_PK) {
        Toast.show({ type: 'error', text1: 'Card payments are not configured in this build' })
        return
      }
      setShowCardEntry(true)
      return
    }

    // If saved card is selected, process payment via card/pay endpoint first
    if (selectedPayMethod?.type === 'card' && selectedPayMethod?.id) {
      setConfirming(true)
      try {
        const payload = {
          payment_method_id: selectedPayMethod.stripe_payment_method_id || selectedPayMethod.id,
          payment_type: 'debit_card',
          amount: sendAmt,
          currency: senderCcy.toLowerCase(),
          description: `Transfer to ${toPhone}`,
        }
        console.log('[STRIPE PAY] Payload:', JSON.stringify(payload))
        console.log('[STRIPE PAY] Selected method:', JSON.stringify(selectedPayMethod))
        const stripeResponse = await api.post('stripe/pay', payload)
        console.log('[STRIPE PAY] Success:', JSON.stringify(stripeResponse.data))
        // Card payment successful, now execute transfer
        console.log('[STRIPE PAY] Now calling executeTransfer...')
        await executeTransfer(true) // skip balance check, payment already processed
        console.log('[STRIPE PAY] executeTransfer completed')
      } catch (err) {
        console.log('[STRIPE PAY] Error response:', JSON.stringify(err.response?.data))
        console.log('[STRIPE PAY] Error status:', err.response?.status)
        const detail = err.response?.data?.detail
        let msg
        if (Array.isArray(detail)) {
          msg = detail.map(d => `${d.loc?.join('.')}: ${d.msg}` || JSON.stringify(d)).join('\n')
        } else if (typeof detail === 'string') {
          msg = detail
        } else {
          msg = err.response?.data?.message || err.message || 'Card payment failed. Please try again.'
        }
        Alert.alert('Card Payment Failed', msg)
        setConfirming(false)
      }
      return
    }

    // For wallet or other payment methods, execute transfer directly
    await executeTransfer()
  }

  // Tokenize the card client-side (raw PAN/CVC never reach our backend),
  // then process the payment and execute the transfer.
  const processCardAndTransfer = async () => {
    if (!cardDetails?.complete) {
      Toast.show({ type: 'error', text1: 'Please fill in all card details' })
      return
    }

    setConfirming(true)
    try {
      const { paymentMethod, error } = await createPaymentMethod({
        paymentMethodType: 'Card',
        paymentMethodData: cardHolderName ? { billingDetails: { name: cardHolderName } } : undefined,
      })
      if (error) throw new Error(error.message)

      await api.post('stripe/pay', {
        payment_method_id: paymentMethod.id,
        payment_type: 'debit_card',
        amount: sendAmt,
        currency: senderCcy.toLowerCase(),
        description: `Transfer to ${toPhone}`,
      })

      // Persist the card for future use — best-effort, doesn't block the transfer
      if (saveCard) {
        try {
          await api.post('payment-methods/card', {
            payment_method_id: paymentMethod.id,
            card_brand: mapStripeBrand(paymentMethod.Card?.brand),
            last4: paymentMethod.Card?.last4,
            expiry_month: paymentMethod.Card?.expiryMonth,
            expiry_year: paymentMethod.Card?.expiryYear,
            holder_name: cardHolderName || undefined,
          })
        } catch { /* non-critical — the transfer already succeeded */ }
      }

      // Close card entry modal
      setShowCardEntry(false)
      setCardDetails(null)
      setCardHolderName('')

      // Now execute the transfer (wallet will have the funds)
      await executeTransfer(true) // true = skip balance check, we just funded it
    } catch (err) {
      const msg =
        err.response?.data?.detail ||
        err.response?.data?.message ||
        err.message ||
        'Card payment failed. Please try again.'
      Alert.alert('Card Payment Failed', String(msg))
      setConfirming(false)
    }
  }

  // Execute the actual transfer
  const executeTransfer = async (skipBalanceCheck = false) => {
    setConfirming(true)
    try {
      // Wallet selected — pre-check balance (skip if using saved payment method or explicit skip)
      const usingSavedPaymentMethod = selectedPayMethod?.id != null
      if (!skipBalanceCheck && !usingSavedPaymentMethod && selectedPayMethod === null) {
        try {
          const { data: freshWallet } = await api.get('wallet/balance')
          setWallet(freshWallet)
          if (parseFloat(freshWallet.balance) < sendAmt) {
            setShowInsufficientModal(true)
            return
          }
        } catch (balanceErr) {
          // If balance check itself fails due to network, proceed — backend will reject if needed
          console.warn('Balance pre-check failed, proceeding to API:', balanceErr.message)
        }
      }

      let responseData
      const resolvedRecipientName = quote?.recipient_name || recipientName.trim() || null

      // Include payment_method_id if a saved payment method is selected
      const paymentMethodId = selectedPayMethod?.id || null

      if (delivery === 'wave') {
        const { data } = await api.post('transfer/wave', {
          pin,
          to_phone:          toPhone,
          amount:            sendAmt,
          send_currency:     senderCcy,
          recv_currency:     destCcy,
          description,
          recipient_name:    resolvedRecipientName,
          payment_method_id: paymentMethodId,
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
          payment_method_id: paymentMethodId,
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
          payment_method_id: paymentMethodId,
          pickup_code:       pickupCode,
        })
        responseData = { ...(data || {}), pickup_code: data?.pickup_code || pickupCode }

      } else {
        const { data } = await api.post('transfer/send', {
          pin,
          to_phone:          toPhone,
          amount:            sendAmt,
          send_currency:     senderCcy,
          recv_currency:     destCcy,
          description,
          payment_method_id: paymentMethodId,
        })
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

      setShowConfirm(false)
      setPin('')
      Haptics.success()
      notifyRecipient(enriched.transaction_ref)
      const receiptSent = await sendReceipt(enriched.transaction_ref, user?.email)
      setResult({ ...enriched, sent_at: new Date().toISOString(), receiptEmailSent: receiptSent })

    } catch (err) {
      Haptics.error()
      const msg =
        err.response?.data?.detail ||
        err.response?.data?.message ||
        err.response?.data?.error ||
        (typeof err.response?.data === 'string' ? err.response.data : null) ||
        err.message ||
        'Transfer failed. Please try again.'
      // Alert renders above the modal so the user always sees the error
      Alert.alert('Transfer Failed', String(msg))
    } finally {
      setConfirming(false)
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

    return (
      <ScrollView style={s.page} contentContainerStyle={s.receiptContent} showsVerticalScrollIndicator={false}>
        <View style={[s.receiptHeader, { paddingTop: insets.top + 32 }]}>
          <PurpleGlow />
          <View style={s.receiptCheck}>
            <Check size={30} color={colors.onDark} strokeWidth={3} />
          </View>
          <Text style={s.receiptTitle}>Transfer successful</Text>
          <Text style={s.receiptAmount} numberOfLines={1} adjustsFontSizeToFit>
            {money(result.send_amount, result.send_currency)}
          </Text>
          <Text style={s.receiptTo}>to {recipientDisplayName || toPhone}</Text>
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
            <Row label="Transfer fee (1.5%)" value={money(result.fee, result.send_currency)} />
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
              setStep('amount')
              setSelectedPayMethod(null)
              setPaymentChosen(false)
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

          <Text style={s.footer}>Questions? Contact support@kalipay.com</Text>
        </View>
      </ScrollView>
    )
  }

  // ── Main screen ───────────────────────────────────────────────────────────────
  const providers = getWalletProvidersForCountry(destCountry.name)
  const phoneEntered = toPhone.length > 5
  const phoneMissing = touchedPhone && !toPhone.trim()
  const canConfirm = paymentChosen && pin.length === 4 && !confirming
  const rateText = `1 ${senderCcy} = ${effectiveRate ? effectiveRate.toFixed(4) : '—'} ${destCcy}`

  const pick = (method) => {
    setSelectedPayMethod(method)
    setPaymentChosen(true)
    setShowPayPicker(false)
  }
  const isPicked = (method) => paymentChosen && (method ? selectedPayMethod?.id === method.id : !selectedPayMethod)

  const savedMethodRow = (m, sub) => (
    <View key={m.id} style={[s.option, isPicked(m) && s.optionActive]}>
      <TouchableOpacity style={s.optionMain} onPress={() => pick(m)} activeOpacity={0.7} accessibilityRole="button">
        <PayMethodBadge method={m} />
        <View style={s.flex}>
          <Text style={s.optionTitle} numberOfLines={2}>{String(m.label || '')}</Text>
          <Text style={s.hint}>{m.is_default ? `${sub} · Default` : sub}</Text>
        </View>
        {isPicked(m) && <CheckCircle size={20} color={colors.primary} />}
      </TouchableOpacity>
      <TouchableOpacity
        style={s.iconBtn}
        onPress={() => deletePaymentMethod(m)}
        activeOpacity={0.6}
        accessibilityRole="button"
        accessibilityLabel={`Delete ${m.label || 'payment method'}`}
      >
        <Trash2 size={18} color={colors.textSoft} />
      </TouchableOpacity>
    </View>
  )

  const addRow = (title, sub, onPress) => (
    <TouchableOpacity style={s.option} onPress={onPress} activeOpacity={0.7} accessibilityRole="button">
      <View style={s.optionMain}>
        <View style={s.badge}><Plus size={18} color={colors.primary} /></View>
        <View style={s.flex}>
          <Text style={[s.optionTitle, { color: colors.primary }]}>{title}</Text>
          <Text style={s.hint}>{sub}</Text>
        </View>
      </View>
    </TouchableOpacity>
  )

  if (step === 'amount') {
    const canGoOn = sendAmt > 0
    return (
      <KeyboardAvoidingView style={s.amountPage} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <PurpleGlow />
        <ScrollView
          contentContainerStyle={[s.column, s.amountContent, { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 16 }]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={s.headerRow}>
            <TouchableOpacity
              style={s.backBtn}
              onPress={() => (navigation.canGoBack() ? navigation.goBack() : navigation.navigate('Main'))}
              activeOpacity={0.7}
              accessibilityRole="button"
              accessibilityLabel="Go back"
            >
              <ArrowLeft size={22} color={colors.onDark} />
            </TouchableOpacity>
            <Text style={s.title} accessibilityRole="header">Send money</Text>
            <View style={s.headerGap} />
          </View>

          <View style={s.sendHero}>
            <TextInput
              style={[s.heroInput, amount.length > 7 && s.heroInputLong]}
              placeholder="0"
              placeholderTextColor={colors.onDarkSoft}
              selectionColor={colors.onDark}
              accessibilityLabel={`Amount to send in ${senderCcy}`}
              // The number pad below types here, so the phone's keyboard stays closed.
              showSoftInputOnFocus={false}
              inputMode={Platform.OS === 'web' ? 'none' : undefined}
              value={amount}
              onChangeText={setAmount}
              autoFocus
            />
            <Text style={s.heroCcy}>{senderCcy}</Text>
            <Text style={s.heroFee}>{canGoOn ? `Fee ${money(fee, senderCcy)} (1.5%)` : 'Fee 1.5%'}</Text>
            <View style={s.walletPill}>
              <Wallet size={16} color={colors.onDark} />
              <Text style={s.walletPillText} numberOfLines={1}>{wallet ? `Wallet • ${money(wallet.balance, wallet.currency || senderCcy)}` : 'Wallet'}</Text>
            </View>
          </View>

          <TextInput
            style={s.noteInput}
            placeholder="Add note"
            placeholderTextColor={colors.onDarkSoft}
            selectionColor={colors.onDark}
            accessibilityLabel="Add note"
            value={description}
            onChangeText={setDescription}
            maxLength={140}
            returnKeyType="done"
          />
          <TouchableOpacity
            style={[s.nextBtn, !canGoOn && s.nextBtnOff]}
            onPress={() => setStep('details')}
            disabled={!canGoOn}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityState={{ disabled: !canGoOn }}
          >
            <Text style={[s.nextText, !canGoOn && s.nextTextOff]}>Send</Text>
          </TouchableOpacity>
          <Keypad onKey={key => setAmount(a => pressKey(String(a), key))} />
        </ScrollView>
      </KeyboardAvoidingView>
    )
  }

  return (
    <KeyboardAvoidingView style={s.page} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        style={s.flex}
        contentContainerStyle={s.pageContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={[s.header, { paddingTop: insets.top + 12 }]}>
          <PurpleGlow />
          <View style={[s.column, s.headerRow]}>
            <TouchableOpacity
              style={s.backBtn}
              onPress={() => setStep('amount')}
              activeOpacity={0.7}
              accessibilityRole="button"
              accessibilityLabel="Go back"
            >
              <ArrowLeft size={22} color={colors.onDark} />
            </TouchableOpacity>
            <Text style={s.title}>Send money</Text>
            <TouchableOpacity style={s.inviteBtn} onPress={inviteFriend} activeOpacity={0.7} accessibilityRole="button">
              <Text style={s.inviteBtnText}>Invite friends</Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity style={s.editAmount} onPress={() => setStep('amount')} activeOpacity={0.7} accessibilityRole="button" accessibilityLabel="Change amount">
            <Text style={s.editAmountText} numberOfLines={1} adjustsFontSizeToFit>{money(sendAmt, senderCcy)}</Text>
            <Text style={s.editAmountHint}>Change amount</Text>
          </TouchableOpacity>
          <Lip />
        </View>

        <View style={s.column}>

          {/* ── Who ── */}
          <Text style={s.sectionTitle}>Recipient</Text>
          <View style={s.card}>
            <TouchableOpacity
              style={s.countryRow}
              onPress={() => setShowCountryPicker(v => !v)}
              activeOpacity={0.7}
              accessibilityRole="button"
              accessibilityLabel={`Country: ${destCountry.name}. Change`}
            >
              <Text style={s.flag}>{destCountry.flag}</Text>
              <Text style={s.countryName}>{destCountry.name}</Text>
              <Text style={s.hint}>{destCcy}</Text>
              {showCountryPicker
                ? <ChevronUp size={18} color={colors.textSoft} />
                : <ChevronDown size={18} color={colors.textSoft} />}
            </TouchableOpacity>

            {showCountryPicker && (
              <ScrollView style={s.countryList} nestedScrollEnabled keyboardShouldPersistTaps="handled">
                {DEST_COUNTRIES.map(c => (
                  <TouchableOpacity
                    key={c.name}
                    style={[s.countryOption, c.name === destCountry.name && s.countryOptionActive]}
                    onPress={() => { setDestCountry(c); setShowCountryPicker(false) }}
                    activeOpacity={0.7}
                    accessibilityRole="button"
                  >
                    <Text style={s.flag}>{c.flag}</Text>
                    <Text style={s.countryName}>{c.name}</Text>
                    <Text style={s.hint}>{c.currency}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            )}

            <View style={[s.field, focused === 'phone' && s.fieldFocused, phoneMissing && s.fieldError]}>
              <TextInput
                style={s.input}
                placeholder="Phone number"
                placeholderTextColor={colors.textSoft}
                accessibilityLabel="Recipient phone number"
                value={toPhone}
                onChangeText={setToPhone}
                onFocus={() => setFocused('phone')}
                onBlur={() => { setFocused(null); setTouchedPhone(true) }}
                keyboardType="phone-pad"
                autoCorrect={false}
              />
              <TouchableOpacity
                style={s.iconBtn}
                onPress={() => navigation.navigate('Recipients')}
                activeOpacity={0.7}
                accessibilityRole="button"
                accessibilityLabel="Saved recipients"
              >
                <UserPlus size={20} color={colors.primary} />
              </TouchableOpacity>
            </View>
            {phoneMissing && <Text style={s.errorText}>Enter the recipient's phone number</Text>}

            {quoteLoading && (
              <View style={s.statusRow}>
                <Spinner size="sm" color={colors.primary} />
                <Text style={s.hint}>Checking recipient…</Text>
              </View>
            )}
            {!quoteLoading && quote?.recipient_found && (
              <View style={s.statusRow}>
                <CheckCircle size={16} color={colors.good} />
                <Text style={s.verified}>{quote.recipient_name} · Verified</Text>
              </View>
            )}
            {!quoteLoading && phoneEntered && quote && !quote.recipient_found && (
              <View style={[s.field, focused === 'name' && s.fieldFocused]}>
                <TextInput
                  style={s.input}
                  placeholder="Recipient full name (required)"
                  placeholderTextColor={colors.textSoft}
                  value={recipientName}
                  onChangeText={setRecipientName}
                  onFocus={() => setFocused('name')}
                  onBlur={() => setFocused(null)}
                  autoCorrect={false}
                />
              </View>
            )}

            {savedRecipients.length > 0 && (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={s.chipScroll}
                contentContainerStyle={s.chips}
                keyboardShouldPersistTaps="handled"
              >
                {savedRecipients.map(r => {
                  const active = toPhone === r.phone_number
                  return (
                    <TouchableOpacity
                      key={r.id || r.phone_number}
                      style={[s.chip, active && s.chipActive]}
                      onPress={() => { setToPhone(r.phone_number); setRecipientName(r.nickname || r.full_name || '') }}
                      activeOpacity={0.7}
                      accessibilityRole="button"
                      accessibilityState={{ selected: active }}
                    >
                      <Text style={[s.chipText, active && s.chipTextActive]} numberOfLines={1}>
                        {r.nickname || r.full_name || r.phone_number}
                      </Text>
                    </TouchableOpacity>
                  )
                })}
              </ScrollView>
            )}
          </View>

          {/* ── How ── */}
          {phoneEntered && (
            <>
              <Text style={s.sectionTitle}>How they get it</Text>
              <View style={s.tiles}>
                {DELIVERY_OPTIONS.map(opt => {
                  const Icon = opt.icon
                  const disabled = opt.needsAccount && quote && !quote.recipient_found
                  const active = delivery === opt.id
                  const soon = opt.id === 'mobile_wallet' && !MOBILE_MONEY_READY
                  return (
                    <TouchableOpacity
                      key={opt.id}
                      style={[s.tile, active && s.tileActive, disabled && s.tileDisabled]}
                      onPress={() => selectDelivery(opt.id)}
                      activeOpacity={0.7}
                      accessibilityRole="button"
                      accessibilityState={{ selected: active, disabled: !!disabled }}
                    >
                      <Icon size={20} color={active ? colors.primary : colors.textSoft} />
                      <View style={s.flex}>
                        <Text style={[s.tileText, active && s.tileTextActive]} numberOfLines={2}>{opt.label}</Text>
                        {(soon || disabled) && (
                          <Text style={s.tileNote} numberOfLines={1}>{soon ? 'Coming soon' : 'No account yet'}</Text>
                        )}
                      </View>
                    </TouchableOpacity>
                  )
                })}
              </View>

              {delivery === 'mobile_wallet' && (
                <View style={s.providers}>
                  {providers.map(p => {
                    const active = mobileWalletProvider === p.id
                    return (
                      <TouchableOpacity
                        key={p.id}
                        style={[s.chip, s.chipOnPage, active && s.chipActive]}
                        onPress={() => setMobileWalletProvider(p.id)}
                        activeOpacity={0.7}
                        accessibilityRole="button"
                        accessibilityState={{ selected: active }}
                      >
                        <Text style={[s.chipText, active && s.chipTextActive]}>{p.name}</Text>
                      </TouchableOpacity>
                    )
                  })}
                  {!providers.length && (
                    <Text style={s.hint}>No mobile money providers available in {destCountry.name}</Text>
                  )}
                </View>
              )}
            </>
          )}

          {/* ── Cost ── */}
          <View style={[s.card, s.costCard]}>
            <View>
              <Row label="Fee (1.5%)" value={money(fee, senderCcy)} first />
              {senderCcy !== destCcy && <Row label="Exchange rate" value={rateLoading ? '…' : rateText} />}
              <Row
                label="They get"
                value={rateLoading ? '…' : receivedAmt != null ? money(receivedAmt, destCcy) : sendAmt > 0 ? '—' : money(0, destCcy)}
                strong
              />
            </View>
          </View>

          <TouchableOpacity
            style={[s.primaryBtn, (!isValid || loading) && s.btnOff]}
            onPress={handleContinue}
            disabled={!isValid || loading}
            activeOpacity={0.85}
            accessibilityRole="button"
          >
            {loading
              ? <Spinner size="sm" color={colors.onDark} />
              : <Text style={[s.primaryBtnText, !isValid && s.btnOffText]}>Continue</Text>}
          </TouchableOpacity>
          <View style={s.trustRow}>
            <Shield size={14} color={colors.textSoft} />
            <Text style={s.hint}>Secure · Under a minute</Text>
          </View>

          {/* ── Recent ── */}
          <View style={s.recentHeader}>
            <Text style={s.recentTitle}>Recent</Text>
            <TouchableOpacity
              onPress={() => navigation.navigate('Main', { screen: 'Transactions' })}
              hitSlop={14}
              activeOpacity={0.7}
              accessibilityRole="button"
            >
              <Text style={s.link}>See all</Text>
            </TouchableOpacity>
          </View>
          <View style={[s.card, s.listCard]}>
            {transactions.length === 0
              ? <Text style={s.empty}>No transactions yet</Text>
              : transactions.map((tx, i) => (
                  <View key={tx.id} style={i > 0 && s.line}>
                    <TransactionItem tx={tx} userId={user?.id} />
                  </View>
                ))
            }
          </View>
        </View>
      </ScrollView>

      {/* ── Review sheet ──
          Hidden (not unmounted) while the card-entry overlay shows: it's a
          plain in-tree View, not a Modal, so it can't paint above this
          Modal's separate native window — hiding this one avoids the clash,
          and showConfirm itself stays true so it reappears once card entry closes. */}
      <Modal
        visible={showConfirm && !showCardEntry}
        animationType="slide"
        transparent
        onRequestClose={() => setShowConfirm(false)}
      >
        <KeyboardAvoidingView style={s.overlay} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <View style={[s.sheet, { paddingBottom: insets.bottom + 16 }]}>
            <SheetHeader title="Review transfer" onClose={() => setShowConfirm(false)} />

            <ScrollView style={s.sheetScroll} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
              <View style={s.hero}>
                <Text style={s.hint}>You send</Text>
                <Text style={s.heroAmount} numberOfLines={1} adjustsFontSizeToFit>{money(sendAmt, senderCcy)}</Text>
              </View>

              <View style={s.card}>
                <Row label="To" value={quote?.recipient_name || recipientName.trim() || toPhone} sub={`${toPhone} · ${destCountry.name}`} first />
                <Row label="Delivery" value={deliveryName(delivery)} sub="Under a minute" />
                <Row label="Transfer fee" value={money(fee, senderCcy)} />
                {senderCcy !== destCcy && <Row label="Exchange rate" value={rateText} />}
                <Row label="They get" value={receivedAmt != null ? money(receivedAmt, destCcy) : '—'} strong />
                <Row label="Total charged" value={money(sendAmt, senderCcy)} strong />
              </View>

              <Text style={s.fieldLabel}>Pay with</Text>
              <TouchableOpacity
                style={[s.option, s.optionOnPage, !paymentChosen && s.optionNeeded]}
                onPress={() => setShowPayPicker(true)}
                activeOpacity={0.7}
                accessibilityRole="button"
              >
                <View style={s.optionMain}>
                  {!paymentChosen
                    ? <Text style={[s.optionTitle, s.flex, { color: colors.primary }]}>Choose how to pay</Text>
                    : <>
                        {selectedPayMethod ? <PayMethodBadge method={selectedPayMethod} /> : <WalletBadge />}
                        <View style={s.flex}>
                          <Text style={s.optionTitle} numberOfLines={1}>{selectedPayMethod ? selectedPayMethod.label : 'Wallet'}</Text>
                          {selectedPayMethod
                            ? selectedPayMethod.last_four ? <Text style={s.hint}>•••{selectedPayMethod.last_four}</Text> : null
                            : wallet ? <Text style={s.hint}>{money(wallet.balance, senderCcy)}</Text> : null}
                        </View>
                      </>
                  }
                  <ChevronRight size={18} color={paymentChosen ? colors.textSoft : colors.primary} />
                </View>
              </TouchableOpacity>

              <Text style={s.smallPrint}>
                Recipient may receive less due to provider fees or foreign taxes. Please be sure you know your recipient.
                Fraudulent transactions may result in the loss of your money with no recourse. To report fraud call 701-515-4355.
              </Text>
            </ScrollView>

            {paymentChosen && (
              <View style={s.pinRow}>
                <Text style={s.pinLabel}>Enter your PIN</Text>
                <TextInput
                  style={[s.pinInput, noOutline, focused === 'pin' && s.fieldFocused]}
                  placeholder="••••"
                  placeholderTextColor={colors.textSoft}
                  accessibilityLabel="PIN"
                  secureTextEntry
                  keyboardType="number-pad"
                  maxLength={4}
                  value={pin}
                  onChangeText={v => setPin(v.replace(/\D/g, ''))}
                  onFocus={() => setFocused('pin')}
                  onBlur={() => setFocused(null)}
                />
              </View>
            )}

            <TouchableOpacity
              style={[s.primaryBtn, s.sheetBtn, !canConfirm && !confirming && s.btnOff]}
              onPress={confirmTransfer}
              disabled={!canConfirm}
              activeOpacity={0.85}
              accessibilityRole="button"
            >
              {confirming
                ? <Spinner size="sm" color={colors.onDark} />
                : <Text style={[s.primaryBtnText, !canConfirm && s.btnOffText]}>Send {money(sendAmt, senderCcy)}</Text>
              }
            </TouchableOpacity>

            {/* ── Payment picker ── */}
            {showPayPicker && (
              <View style={s.pickerOverlay}>
                <TouchableOpacity style={s.flex} activeOpacity={1} onPress={() => setShowPayPicker(false)} accessibilityLabel="Close" />
                <View style={[s.pickerSheet, { paddingBottom: insets.bottom + 12 }]}>
                  <SheetHeader title="Pay with" onClose={() => setShowPayPicker(false)} />
                  <ScrollView style={s.pickerScroll} showsVerticalScrollIndicator={false}>
                    <TouchableOpacity
                      style={[s.option, isPicked(null) && s.optionActive]}
                      onPress={() => pick(null)}
                      activeOpacity={0.7}
                      accessibilityRole="button"
                    >
                      <View style={s.optionMain}>
                        <WalletBadge />
                        <View style={s.flex}>
                          <Text style={s.optionTitle}>Wallet</Text>
                          <Text style={s.hint}>{wallet ? money(wallet.balance, senderCcy) : 'Balance'}</Text>
                        </View>
                        {isPicked(null) && <CheckCircle size={20} color={colors.primary} />}
                      </View>
                    </TouchableOpacity>

                    {(savedCards.length > 0 || STRIPE_PK) && <Text style={s.fieldLabel}>Cards</Text>}
                    {savedCards.map(m => savedMethodRow(m,
                      m.last_four ? `•••${m.last_four}`
                      : m.expiry_month ? `Expires ${String(m.expiry_month).padStart(2, '0')}/${m.expiry_year}`
                      : 'Card'))}
                    {STRIPE_PK && addRow('Add new card', 'Credit or debit card', showAddCardDuringPayment)}

                    <Text style={s.fieldLabel}>Bank accounts</Text>
                    {savedACH.map(m => savedMethodRow(m, 'Bank account'))}
                    {addRow('Add bank account', 'ACH bank transfer', goAddPaymentMethod)}

                    {savedMobileWallets.length > 0 && <Text style={s.fieldLabel}>Mobile Money</Text>}
                    {savedMobileWallets.map(m => savedMethodRow(m, 'Mobile wallet'))}
                  </ScrollView>
                </View>
              </View>
            )}
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* ── Not enough money ── */}
      <Modal
        visible={showInsufficientModal}
        animationType="slide"
        transparent
        onRequestClose={() => setShowInsufficientModal(false)}
      >
        <View style={s.overlay}>
          <TouchableOpacity style={s.flex} activeOpacity={1} onPress={() => setShowInsufficientModal(false)} accessibilityLabel="Close" />
          <View style={[s.sheet, { paddingBottom: insets.bottom + 12 }]}>
            <SheetHeader title="Not enough in your wallet" onClose={() => setShowInsufficientModal(false)} />
            <ScrollView style={s.sheetScroll} showsVerticalScrollIndicator={false}>
              <View style={s.card}>
                <Row label="Your balance" value={money(walletBalance, senderCcy)} first />
                <Row label="Transfer amount" value={money(sendAmt, senderCcy)} />
                <Row label="You still need" value={money(shortfall, senderCcy)} strong color={colors.bad} />
              </View>

              {paymentMethods.length > 0 && <Text style={s.fieldLabel}>Pay with a saved method</Text>}
              {paymentMethods.map(m => (
                <TouchableOpacity
                  key={m.id}
                  style={[s.option, s.optionOnPage]}
                  onPress={() => selectMethodAndConfirm(m)}
                  activeOpacity={0.7}
                  accessibilityRole="button"
                >
                  <View style={s.optionMain}>
                    <PayMethodBadge method={m} />
                    <View style={s.flex}>
                      <Text style={s.optionTitle} numberOfLines={2}>{String(m.label || '')}</Text>
                      <Text style={[s.hint, s.capital]}>
                        {m.type === 'card' && m.expiry_month
                          ? `Expires ${String(m.expiry_month).padStart(2, '0')}/${String(m.expiry_year || '')}`
                          : String(m.type || '').replace(/_/g, ' ')}
                      </Text>
                    </View>
                    <ChevronRight size={18} color={colors.textSoft} />
                  </View>
                </TouchableOpacity>
              ))}
            </ScrollView>
            <TouchableOpacity
              style={[s.primaryBtn, s.sheetBtn]}
              onPress={() => { setShowInsufficientModal(false); navigation.navigate('CashIn') }}
              activeOpacity={0.85}
              accessibilityRole="button"
            >
              <Text style={s.primaryBtnText}>Add money to wallet</Text>
            </TouchableOpacity>
            <TouchableOpacity style={s.textBtn} onPress={() => setShowInsufficientModal(false)} activeOpacity={0.7} accessibilityRole="button">
              <Text style={s.link}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* ── Card entry overlay ──
          Deliberately a plain View, not RN's <Modal>: Stripe's CardField uses
          Jetpack Compose internally, and Modal hosts its content in a separate
          Android Dialog window with no ViewTreeLifecycleOwner, which crashes
          Compose on mount ("ViewTreeLifecycleOwner not found"). Rendering this
          in-tree instead keeps it under the Activity's own lifecycle owner. */}
      {showCardEntry && STRIPE_PK && (
        <View style={s.cardEntryOverlay}>
          <TouchableOpacity style={s.flex} activeOpacity={1} onPress={() => setShowCardEntry(false)} accessibilityLabel="Close" />
          <View style={[s.sheet, { paddingBottom: insets.bottom + 20 }]}>
            <SheetHeader title="Card details" onClose={() => setShowCardEntry(false)} />
            <View style={s.sheetBody}>
              {/* Entered directly into Stripe's field; the raw
                  number/CVC are sent straight to Stripe and never touch our backend */}
              <CardField
                postalCodeEnabled={false}
                placeholders={{ number: '1234 5678 9012 3456' }}
                style={s.cardField}
                cardStyle={CARD_FIELD_STYLE}
                onCardChange={setCardDetails}
              />
              <Text style={s.fieldLabel}>Name on card (optional)</Text>
              <View style={[s.field, s.fieldOnPage, focused === 'holder' && s.fieldFocused]}>
                <TextInput
                  style={s.input}
                  accessibilityLabel="Name on card"
                  value={cardHolderName}
                  onChangeText={setCardHolderName}
                  onFocus={() => setFocused('holder')}
                  onBlur={() => setFocused(null)}
                />
              </View>
              <View style={s.switchRow}>
                <Text style={s.switchLabel}>Save card for future payments</Text>
                <Switch value={saveCard} onValueChange={setSaveCard} trackColor={{ true: colors.primary }} />
              </View>
            </View>
            <TouchableOpacity
              style={[s.primaryBtn, s.sheetBtn, !confirming && !cardDetails?.complete && s.btnOff]}
              onPress={processCardAndTransfer}
              disabled={confirming || !cardDetails?.complete}
              activeOpacity={0.85}
              accessibilityRole="button"
            >
              {confirming
                ? <Spinner size="sm" color={colors.onDark} />
                : <Text style={[s.primaryBtnText, !cardDetails?.complete && s.btnOffText]}>Pay {money(sendAmt, senderCcy)} and send</Text>
              }
            </TouchableOpacity>
            <View style={s.trustRow}>
              <Shield size={14} color={colors.textSoft} />
              <Text style={s.hint}>Your card details are encrypted</Text>
            </View>
          </View>
        </View>
      )}

      {/* ── Bottom bar, same look as the main tabs ── */}
      <View style={[s.nav, { paddingBottom: insets.bottom + 6 }]}>
        {NAV_TABS.map(({ label, icon: Icon, screen }) => screen === 'QR' ? (
          <ScanTab key={screen} onPress={() => navigation.navigate('QR', { tab: 'pay' })} />
        ) : (
          <TouchableOpacity
            key={screen}
            style={s.navTab}
            onPress={() => navigation.navigate('Main', { screen })}
            activeOpacity={0.7}
            accessibilityRole="button"
          >
            <Icon size={Icon === Avatar ? 26 : 24} color={colors.textSoft} />
            <Text style={s.navLabel}>{label}</Text>
          </TouchableOpacity>
        ))}
      </View>

    </KeyboardAvoidingView>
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

function WalletBadge() {
  return <View style={s.badge}><Wallet size={18} color={colors.primary} /></View>
}

function PayMethodBadge({ method }) {
  if (!method) return null
  const brand = method.type === 'card' ? BRAND_LOGO[method.card_brand] : TYPE_BADGE[method.type]
  if (brand) {
    return (
      <View style={[s.badge, { backgroundColor: brand.bg }]}>
        <Text style={[s.badgeText, { color: brand.fg }]}>{brand.text}</Text>
      </View>
    )
  }
  const Icon = method.type === 'card' ? CreditCard : getProviderById(method.type) ? Smartphone : Building2
  return <View style={s.badge}><Icon size={18} color={colors.primary} /></View>
}

// The page draws its own focus border, so the browser's black box is not needed.
const noOutline = Platform.OS === 'web' ? { outlineStyle: 'none' } : null

const s = StyleSheet.create({
  flex:        { flex: 1, minWidth: 0 },
  page:        { flex: 1, backgroundColor: colors.page },
  pageContent: { paddingBottom: 32 },
  column:      { width: '100%', maxWidth: 600, alignSelf: 'center', paddingHorizontal: 20 },
  capital:     { textTransform: 'capitalize' },
  hint:        { fontSize: 13, color: colors.textSoft },
  link:        { fontSize: 14, fontWeight: '600', color: colors.primary },
  iconBtn:     { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },

  // ── Header ───────────────────────────────────────────────────────────────────
  header:        { backgroundColor: colors.deep, overflow: 'hidden', marginBottom: -24 },
  headerRow:     { flexDirection: 'row', alignItems: 'center', gap: 4 },
  backBtn:       { width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.16)', alignItems: 'center', justifyContent: 'center' },
  headerGap:     { width: 44 },
  title:         { flex: 1, fontSize: 17, fontWeight: '700', textAlign: 'center', color: colors.onDark },
  inviteBtn:     { height: 44, justifyContent: 'center' },
  inviteBtnText: { fontSize: 14, fontWeight: '600', color: colors.onDarkSoft },

  // ── Cards and rows ───────────────────────────────────────────────────────────
  sectionTitle: { fontSize: 17, fontWeight: '700', color: colors.text, marginTop: 24, marginBottom: 10 },
  card:         { backgroundColor: colors.card, borderRadius: 18, borderWidth: 1, borderColor: colors.line, paddingHorizontal: 16, paddingVertical: 6 },
  line:         { borderTopWidth: 1, borderTopColor: colors.line },
  row:          { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16, paddingVertical: 12 },
  rowLabel:     { fontSize: 14, lineHeight: 20, color: colors.textSoft },
  rowRight:     { flex: 1, alignItems: 'flex-end' },
  rowValue:     { fontSize: 14, lineHeight: 20, fontWeight: '500', color: colors.text, textAlign: 'right', fontVariant: ['tabular-nums'] },
  rowStrong:    { fontSize: 16, fontWeight: '700' },
  rowSub:       { fontSize: 12, color: colors.textSoft, marginTop: 2, textAlign: 'right' },

  // ── Fields ───────────────────────────────────────────────────────────────────
  field:        { flexDirection: 'row', alignItems: 'center', minHeight: 50, marginTop: 4, marginBottom: 8, paddingLeft: 14, paddingRight: 4, borderRadius: 16, borderWidth: 1.5, borderColor: colors.line, backgroundColor: colors.page },
  fieldOnPage:  { backgroundColor: colors.card },
  fieldFocused: { borderColor: colors.primary, backgroundColor: colors.card },
  fieldError:   { borderColor: colors.bad },
  fieldLabel:   { fontSize: 14, fontWeight: '600', color: colors.text, marginTop: 20, marginBottom: 8 },
  errorText:    { fontSize: 13, color: colors.bad, marginTop: -2, marginBottom: 8 },
  input:        { flex: 1, minWidth: 0, alignSelf: 'stretch', fontSize: 16, color: colors.text, paddingVertical: 0, ...noOutline },

  countryRow:          { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48 },
  flag:                { fontSize: 20, color: colors.text },
  countryName:         { flex: 1, fontSize: 16, fontWeight: '500', color: colors.text },
  countryList:         { maxHeight: 264, marginHorizontal: -8, marginBottom: 8 },
  countryOption:       { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44, paddingHorizontal: 8, borderRadius: 10 },
  countryOptionActive: { backgroundColor: colors.primarySoft },

  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  verified:  { flex: 1, fontSize: 14, fontWeight: '500', color: colors.good },

  chipScroll:     { marginHorizontal: -16, marginBottom: 6 },
  chips:          { flexDirection: 'row', gap: 8, paddingHorizontal: 16 },
  chip:           { minHeight: 40, maxWidth: 200, justifyContent: 'center', paddingHorizontal: 16, borderRadius: 20, borderWidth: 1.5, borderColor: 'transparent', backgroundColor: colors.page },
  chipOnPage:     { backgroundColor: colors.card, borderColor: colors.line },
  chipActive:     { backgroundColor: colors.primarySoft, borderColor: colors.primary },
  chipText:       { fontSize: 14, fontWeight: '500', color: colors.text },
  chipTextActive: { color: colors.primary },

  // ── Delivery ─────────────────────────────────────────────────────────────────
  tiles:          { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tile:           { flexGrow: 1, flexBasis: '45%', flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 60, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 18, borderWidth: 1.5, borderColor: colors.line, backgroundColor: colors.card },
  tileActive:     { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  tileDisabled:   { backgroundColor: colors.page },
  tileText:       { fontSize: 14, fontWeight: '600', color: colors.text },
  tileTextActive: { color: colors.primary },
  tileNote:       { fontSize: 12, color: colors.textSoft, marginTop: 2 },
  providers:      { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },

  // ── Amount, in the header ───────────────────────────────────────────────────────────────────
  amountPage:     { flex: 1, backgroundColor: colors.deep, overflow: 'hidden' },
  amountContent:  { flexGrow: 1 },
  sendHero:       { flexGrow: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 20 },
  heroInput:      { width: '100%', height: 68, fontSize: 56, fontWeight: '600', textAlign: 'center', color: colors.onDark, paddingVertical: 0, fontVariant: ['tabular-nums'], ...noOutline },
  heroInputLong:  { fontSize: 38 },
  heroCcy:        { fontSize: 16, fontWeight: '600', color: colors.onDark },
  heroFee:        { marginTop: 8, fontSize: 14, color: colors.onDarkSoft },
  walletPill:     { flexDirection: 'row', alignItems: 'center', gap: 8, maxWidth: '100%', minHeight: 36, marginTop: 14, paddingHorizontal: 16, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.18)' },
  walletPillText: { flexShrink: 1, fontSize: 14, fontWeight: '600', color: colors.onDark },
  noteInput:      { height: 50, paddingHorizontal: 16, borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.16)', fontSize: 16, color: colors.onDark, ...noOutline },
  nextBtn:        { height: 52, marginTop: 12, marginBottom: 20, borderRadius: 26, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  nextBtnOff:     { backgroundColor: 'rgba(255,255,255,0.3)' },
  nextText:       { fontSize: 16, fontWeight: '700', color: colors.text },
  nextTextOff:    { color: colors.onDark },
  editAmount:     { alignItems: 'center', paddingTop: 12, paddingHorizontal: 20 },
  editAmountText: { fontSize: 34, fontWeight: '700', color: colors.onDark, fontVariant: ['tabular-nums'] },
  editAmountHint: { marginTop: 2, fontSize: 14, color: colors.onDarkSoft },
  costCard:        { marginTop: 24 },

  // ── Buttons ──────────────────────────────────────────────────────────────────
  primaryBtn:       { minHeight: 52, marginTop: 24, borderRadius: 26, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  primaryBtnText:   { fontSize: 16, fontWeight: '600', color: colors.onDark },
  btnOff:           { backgroundColor: '#DFE2EB' },
  btnOffText:       { color: colors.textSoft },
  secondaryBtn:     { minHeight: 52, borderRadius: 26, borderWidth: 1.5, borderColor: colors.line, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  secondaryBtnText: { fontSize: 16, fontWeight: '600', color: colors.text },
  textBtn:          { minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  trustRow:         { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6, marginTop: 12 },

  recentHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginTop: 32, marginBottom: 10 },
  recentTitle:  { fontSize: 17, fontWeight: '700', color: colors.text },
  listCard:     { paddingVertical: 0 },
  empty:        { fontSize: 14, color: colors.textSoft, textAlign: 'center', paddingVertical: 28 },

  // ── Sheets ───────────────────────────────────────────────────────────────────
  overlay:          { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(10,22,40,0.55)' },
  cardEntryOverlay: { ...StyleSheet.absoluteFillObject, justifyContent: 'flex-end', backgroundColor: 'rgba(10,22,40,0.55)', zIndex: 1000, elevation: 20 },
  sheet:            { width: '100%', maxWidth: 600, alignSelf: 'center', maxHeight: '94%', backgroundColor: colors.page, borderTopLeftRadius: 24, borderTopRightRadius: 24, overflow: 'hidden' },
  sheetHeader:      { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingLeft: 20, paddingRight: 8, paddingTop: 10, paddingBottom: 4 },
  sheetTitle:       { flex: 1, fontSize: 18, fontWeight: '700', color: colors.text },
  sheetScroll:      { flexGrow: 0, flexShrink: 1, paddingHorizontal: 20 },
  sheetBody:        { paddingHorizontal: 20, paddingTop: 8 },
  sheetBtn:         { marginHorizontal: 20, marginTop: 12 },
  hero:             { paddingTop: 4, paddingBottom: 16 },
  heroAmount:       { fontSize: 32, lineHeight: 42, fontWeight: '700', color: colors.text, letterSpacing: -0.5, fontVariant: ['tabular-nums'] },
  smallPrint:       { fontSize: 12, lineHeight: 17, color: colors.textSoft, marginTop: 12, marginBottom: 12 },
  pinRow:           { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.line },
  pinLabel:         { fontSize: 15, fontWeight: '600', color: colors.text },
  pinInput:         { width: 140, height: 50, borderRadius: 16, borderWidth: 1.5, borderColor: colors.line, backgroundColor: colors.card, textAlign: 'center', fontSize: 20, letterSpacing: 8, color: colors.text, paddingVertical: 0 },

  option:       { flexDirection: 'row', alignItems: 'center', minHeight: 64, marginBottom: 8, borderRadius: 18, borderWidth: 1.5, borderColor: colors.line, backgroundColor: colors.card },
  optionOnPage: { marginBottom: 0 },
  optionActive: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  optionNeeded: { borderColor: colors.primary },
  optionMain:   { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 10 },
  optionTitle:  { fontSize: 15, fontWeight: '600', color: colors.text },
  badge:        { width: 44, height: 32, borderRadius: 8, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  badgeText:    { fontSize: 11, fontWeight: '800' },

  pickerOverlay: { ...StyleSheet.absoluteFillObject, justifyContent: 'flex-end', backgroundColor: 'rgba(10,22,40,0.45)' },
  pickerSheet:   { maxHeight: '92%', backgroundColor: colors.page, borderTopLeftRadius: 24, borderTopRightRadius: 24 },
  pickerScroll:  { flexGrow: 0, flexShrink: 1, paddingHorizontal: 20, paddingTop: 4 },

  cardField:   { width: '100%', height: 52 },
  switchRow:   { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 48 },
  switchLabel: { flex: 1, fontSize: 15, color: colors.text },

  // ── Receipt ──────────────────────────────────────────────────────────────────
  receiptContent: { paddingBottom: 32, gap: 20 },
  receiptBody:    { gap: 12 },
  receiptHeader:  { alignItems: 'center', overflow: 'hidden', backgroundColor: colors.deep },
  receiptCheck:   { width: 56, height: 56, borderRadius: 28, backgroundColor: colors.good, alignItems: 'center', justifyContent: 'center', marginBottom: 14 },
  receiptTitle:   { fontSize: 15, color: colors.onDarkSoft },
  receiptAmount:  { paddingHorizontal: 20, fontSize: 34, lineHeight: 46, fontWeight: '700', color: colors.onDark, letterSpacing: -0.5, fontVariant: ['tabular-nums'] },
  receiptLip: { alignSelf: 'stretch' },
  receiptTo:      { paddingHorizontal: 20, fontSize: 15, color: colors.onDark, textAlign: 'center' },
  pickup:         { alignItems: 'center', paddingVertical: 18, borderColor: colors.primary, borderWidth: 1.5 },
  pickupLabel:    { fontSize: 14, fontWeight: '600', color: colors.text },
  pickupCode:     { fontSize: 36, lineHeight: 48, fontWeight: '700', letterSpacing: 6, color: colors.primary, fontVariant: ['tabular-nums'] },
  emailRow:       { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: 8 },
  emailText:      { flexShrink: 1, fontSize: 13, color: colors.textSoft },
  footer:         { fontSize: 13, color: colors.textSoft, textAlign: 'center' },

  // ── Bottom bar ───────────────────────────────────────────────────────────────
  nav:      { flexDirection: 'row', backgroundColor: colors.card, borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 8 },
  navTab:   { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 48 },
  navLabel: { fontSize: 11, fontWeight: '600', color: colors.textSoft, marginTop: 3 },
})
