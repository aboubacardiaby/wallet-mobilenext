import { useState, useEffect, useRef, useCallback } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { useFocusEffect, useNavigation } from '@react-navigation/native'
import Toast from 'react-native-toast-message'
import { CardField, useStripe } from '@stripe/stripe-react-native'
import { Banknote, AlertCircle, CheckCircle2, Landmark, Zap } from 'lucide-react-native'
import api from '../api/client'
import Spinner from '../components/Spinner'
import useWalletBalance from '../hooks/useWalletBalance'
import { BANK_FLOW_AVAILABLE } from '../config/bankFlow'
import {
  stripClientSecret, takeClientSecret, confirmErrorMessage, isInFlight, walletCreditRow, showRetryNotice,
} from '../utils/topUpFlow'
import AmountPage from '../components/AmountPage'
import { PadLink } from '../components/PadPage'
import useBankPayments from '../hooks/useBankPayments'
import useBankTransfers from '../hooks/useBankTransfers'
import useStepBack from '../hooks/useStepBack'
import { AmountTop, Button, Card, MenuRow, Page, Row, ui } from '../components/ui'
import { colors } from '../theme/colors'

// Wallet top-up by card (spec 001-wallet-top-up, T033/T034f).
//
// Flow: the server records a Pending top-up and creates a Stripe PaymentIntent, returning
// a one-time `client_secret`; this screen confirms it with Stripe's SDK (which also runs
// 3-D Secure), so card details go from the device straight to Stripe and never touch this
// app's backend. The client NEVER reports success: after confirming it only polls the
// top-up, and the wallet is treated as credited only when the server says Completed
// (which the server decides from a verified provider webhook).
//
// The client secret can complete a charge. It is kept in a ref for the duration of the
// confirmation, stripped from anything put in React state, and never logged or persisted.
//
// Bank (ACH) funding will use Stripe's own collector and mandate flow only (human decision
// 2026-09-19, T034d); manually entered bank accounts are never offered here.

const STRIPE_PK = process.env.EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY
// The web version has no card payments, and then an agent is the only way.
const CARD_AVAILABLE = !!STRIPE_PK
const AMOUNT_RE = /^\d{1,9}(\.\d{1,2})?$/
const POLL_MS = 3000
const POLL_MAX = 20

// CardField's `cardStyle` prop is native-only config, not RN's `style` — it must be a
// plain object; StyleSheet.create() refs resolve only for `style`.
const CARD_FIELD_STYLE = {
  backgroundColor: colors.tint,
  borderWidth: 0,
  borderRadius: 16,
  fontSize: 16,
  textColor: colors.text,
  placeholderColor: colors.textSoft,
}

const STATUS_COPY = {
  Created:        { label: 'Starting',        hint: 'Setting up your top-up…' },
  Pending:        { label: 'Waiting',         hint: 'Your payment was submitted. Your balance updates automatically once it is confirmed.' },
  Processing:     { label: 'Processing',      hint: 'Your payment is being processed. Bank transfers can take a few business days.' },
  RequiresAction: { label: 'Action needed',   hint: 'Your bank or card needs one more step to finish this top-up.' },
  Completed:      { label: 'Added to wallet', hint: 'The money is in your wallet.' },
  Failed:         { label: 'Failed',          hint: 'This payment did not go through. You have not been charged and your balance is unchanged.' },
  Expired:        { label: 'Expired',         hint: 'This top-up expired before it was confirmed. Your balance is unchanged.' },
  Cancelled:      { label: 'Cancelled',       hint: 'This top-up was cancelled. Your balance is unchanged.' },
  UnderReview:    { label: 'Under review',    hint: 'We are reviewing this payment. Your balance will not change until the review is finished.' },
  Reversed:       { label: 'Reversed',        hint: 'This top-up was reversed.' },
}
const STALLED_HINT =
  'This is taking longer than usual. You can leave this screen; your balance updates automatically once the payment is confirmed.'

const newKey = () => `topup-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`
const money = (value, currency) => `${Number(value).toFixed(2)} ${currency}`
const apiMessage = (err, fallback) =>
  err.response?.data?.error?.message || err.response?.data?.detail || fallback

export default function TopUpScreen() {
  const navigation = useNavigation()
  const { confirmPayment } = useStripe()
  const { wallet, loading: walletLoading, refresh: refreshWallet } = useWalletBalance()

  // First the amount, then the rest.
  const [step, setStep] = useState('amount')
  const backToAmount = useCallback(() => setStep('amount'), [])
  const [amount, setAmount] = useState('')
  const [cardComplete, setCardComplete] = useState(false)
  const [busy, setBusy] = useState(false)
  const [hasSession, setHasSession] = useState(false) // a top-up exists that still needs a successful confirmation
  const [topUp, setTopUp] = useState(null)             // server view, never contains the client secret
  const [stalled, setStalled] = useState(false)

  // One idempotency key per distinct request, so a retry after a timeout replays the same
  // top-up instead of creating a second one.
  const attempt = useRef({ fingerprint: null, key: null })
  // In-memory only: { walletId, topUpId, clientSecret } while the card is being confirmed.
  const session = useRef(null)
  const pollTimer = useRef(null)
  const mounted = useRef(true)

  const currency = wallet?.currency || 'USD'
  const amountValid = AMOUNT_RE.test(amount) && Number(amount) > 0
  const showPanel = topUp && !hasSession
  const bankAvailable = currency === 'USD' && BANK_FLOW_AVAILABLE
  // A transfer to Kalipeh's own bank account, where there is one in this currency.
  const { accounts, transfers, failed: accountsUnknown, refresh: refreshBank } = useBankTransfers()
  // Paid at once from the customer's own bank, where a bank or payment company offers that.
  const { banks, notice: testBank, failed: banksUnknown, refresh: refreshBanks } = useBankPayments()
  useFocusEffect(useCallback(() => { refreshBank(); refreshBanks() }, [refreshBank, refreshBanks]))
  const ownBank = !!accounts?.length
  const openTransfers = transfers?.filter(t => isInFlight(t.status)) || []
  const onlyCash = !CARD_AVAILABLE && !bankAvailable && (accounts ? !ownBank : accountsUnknown) && (banks ? !banks.length : banksUnknown)
  const payCash = () => navigation.navigate('CashIn', { amount })
  useStepBack(step === 'details' && !showPanel && !hasSession && !busy, backToAmount)

  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
      clearTimeout(pollTimer.current)
      session.current = null // the secret does not outlive the screen
    }
  }, [])

  const poll = useCallback((walletId, topUpId, count) => {
    pollTimer.current = setTimeout(async () => {
      try {
        const { data } = await api.get(`wallets/${walletId}/top-ups/${topUpId}`)
        if (!mounted.current) return
        const next = stripClientSecret(data.top_up)
        setTopUp(next)
        if (next.status === 'Completed') {
          refreshWallet()
          Toast.show({ type: 'success', text1: 'Money added to your wallet' })
          return
        }
        if (!isInFlight(next.status)) return
      } catch {
        // Transient poll failure: keep trying until the poll budget is spent.
      }
      if (!mounted.current) return
      if (count < POLL_MAX) poll(walletId, topUpId, count + 1)
      else setStalled(true)
    }, POLL_MS)
  }, [refreshWallet])

  const endSession = () => {
    session.current = null
    attempt.current = { fingerprint: null, key: null }
    setHasSession(false)
  }

  // Confirm the PaymentIntent with the card entered in the CardField. Success here means
  // Stripe accepted the payment details, NOT that the wallet is credited.
  const confirmSession = async () => {
    const current = session.current
    if (!current) return
    const { error } = await confirmPayment(current.clientSecret, { paymentMethodType: 'Card' })
    if (!mounted.current) return
    if (error) {
      // Declined, cancelled 3-D Secure, etc. Keep the SAME top-up so a retry (perhaps with
      // another card) does not create another one.
      Toast.show({ type: 'error', text1: confirmErrorMessage(error) })
      return
    }
    const { walletId, topUpId } = current
    endSession()
    setStalled(false)
    // Show the server's view of the top-up (Pending until the verified webhook arrives).
    try {
      const { data } = await api.get(`wallets/${walletId}/top-ups/${topUpId}`)
      if (mounted.current) setTopUp(stripClientSecret(data.top_up))
    } catch {
      // The panel appears on the first successful poll.
    }
    poll(walletId, topUpId, 0)
  }

  const submit = async () => {
    if (!STRIPE_PK) return Toast.show({ type: 'error', text1: 'Card payments are not available in this build.' })
    if (!wallet?.wallet_id) return Toast.show({ type: 'error', text1: 'Wallet is not ready yet. Try again in a moment.' })
    if (!amountValid) return Toast.show({ type: 'error', text1: 'Enter a valid amount, e.g. 25.00' })
    if (!cardComplete) return Toast.show({ type: 'error', text1: 'Enter your complete card details' })

    setBusy(true)
    try {
      if (!session.current) {
        const normalized = Number(amount).toFixed(2)
        const fingerprint = `${wallet.wallet_id}|${normalized}|${currency}`
        if (attempt.current.fingerprint !== fingerprint) {
          attempt.current = { fingerprint, key: newKey() }
        }
        const { data } = await api.post(
          `wallets/${wallet.wallet_id}/top-ups`,
          { amount: normalized, currency, funding_method: 'card' }, // decimal string: the API rejects binary floats
          { headers: { 'Idempotency-Key': attempt.current.key } },
        )
        const secret = takeClientSecret(data.top_up)
        const safe = stripClientSecret(data.top_up)
        if (!secret) {
          // Nothing left to confirm on this device (already confirmed, failed, or no provider).
          attempt.current = { fingerprint: null, key: null }
          setTopUp(safe)
          if (isInFlight(safe.status)) poll(wallet.wallet_id, safe.id, 0)
          return
        }
        session.current = { walletId: wallet.wallet_id, topUpId: safe.id, clientSecret: secret }
        setHasSession(true)
      }
      await confirmSession()
    } catch (err) {
      Toast.show({ type: 'error', text1: apiMessage(err, 'Could not start your top-up. Please try again.') })
    } finally {
      if (mounted.current) setBusy(false)
    }
  }

  // Abandon a top-up whose card was never accepted (the secret is discarded, so it can
  // no longer be confirmed from this device).
  const abandon = async () => {
    const current = session.current
    endSession()
    if (!current) return
    try {
      await api.post(`wallets/${current.walletId}/top-ups/${current.topUpId}/cancel`)
    } catch {
      // Best effort: an unconfirmed top-up that cannot be cancelled is harmless.
    }
  }

  const reset = () => {
    clearTimeout(pollTimer.current)
    setTopUp(null)
    setStalled(false)
    setAmount('')
    setStep('amount')
  }

  const status = topUp ? (STATUS_COPY[topUp.status] || { label: topUp.status, hint: '' }) : null
  const inFlight = topUp && isInFlight(topUp.status)
  const creditRow = topUp ? walletCreditRow(topUp.status) : null
  const canSubmit = amountValid && cardComplete && !!STRIPE_PK && !busy

  // A started payment keeps its amount, so the first step is closed until it is done or cancelled.
  const locked = hasSession || busy
  if (step === 'amount' && !showPanel && !locked) {
    return (
      <AmountPage
        title="Add money"
        amount={amount}
        onChange={setAmount}
        currency={currency}
        hint={onlyCash ? 'Next you get a code to show to an agent.' : 'The fee, if any, is shown before any money is added.'}
        canGoOn={amountValid}
        onNext={onlyCash ? payCash : () => setStep('details')}
        onBack={() => navigation.goBack()}
        extra={openTransfers.length ? <PadLink title="See your bank transfers" onPress={() => navigation.navigate('BankTransfer')} /> : null}
      />
    )
  }

  return (
    <Page
      title="Add money"
      onBack={showPanel || locked ? undefined : backToAmount}
      hero={showPanel ? null : <AmountTop text={money(amount, currency)} onPress={locked ? undefined : backToAmount} />}
    >
      {showPanel ? (
        <>
          <Card style={s.panel}>
            <View style={s.statusRow}>
              {inFlight && !stalled
                ? <Spinner size="sm" color={colors.primary} />
                : topUp.status === 'Completed'
                  ? <CheckCircle2 size={24} color={colors.good} />
                  : <AlertCircle size={24} color={colors.textSoft} />}
              <Text style={s.statusLabel}>{status.label}</Text>
            </View>
            <Text style={ui.body}>{inFlight && stalled ? STALLED_HINT : status.hint}</Text>
            {topUp.next_action?.instructions
              ? <Text style={[ui.body, { color: colors.text }]}>{topUp.next_action.instructions}</Text>
              : null}
          </Card>
          <Card style={s.details}>
            <Row first label="You pay" value={money(topUp.gross_amount, topUp.currency)} />
            <Row label="Fee" value={money(topUp.fee_amount, topUp.currency)} />
            {creditRow
              ? <Row label={creditRow.label} value={money(topUp.net_amount, topUp.currency)} strong />
              : null}
            <Row label="Reference" value={topUp.reference} />
          </Card>

          {/* No cancel here on purpose: once the card has been submitted to Stripe the payment
              can still succeed, and cancelling our record would leave it with nothing to credit. */}
          {!inFlight && <Button title="Done" onPress={reset} style={s.done} />}
        </>
      ) : (
        <>
          {CARD_AVAILABLE && (
            <>
              <Text style={ui.label}>Card</Text>
              <CardField
                postalCodeEnabled
                placeholders={{ number: '1234 5678 9012 3456' }}
                style={s.cardField}
                cardStyle={CARD_FIELD_STYLE}
                onCardChange={(details) => setCardComplete(!!details?.complete)}
              />
              <Text style={[ui.hint, s.cardHint]}>
                Debit or credit. Your card details go straight to Stripe and are never stored by this app.
              </Text>

              {showRetryNotice({ hasSession, busy }) && (
                <Text style={s.retry}>
                  Your payment did not go through. Check your card or use another one, then try again.
                </Text>
              )}

              <Button
                title={hasSession ? 'Try again' : amountValid ? `Add ${money(amount, currency)}` : 'Add money'}
                onPress={submit}
                disabled={!canSubmit}
                loading={busy}
              />
              {hasSession && !busy && <Button title="Cancel this top-up" kind="text" onPress={abandon} style={s.cancel} />}
            </>
          )}

          <Text style={[ui.sectionTitle, CARD_AVAILABLE && s.other]}>{CARD_AVAILABLE ? 'Other ways' : 'How do you want to pay?'}</Text>
          <Card>
            <MenuRow
              first
              icon={Banknote}
              title="Cash with an agent"
              sub="Give cash and a code to an agent"
              onPress={!hasSession && !busy ? payCash : null}
            />
            {!!banks?.length && (
              <MenuRow
                icon={Zap}
                title="Pay from your bank"
                sub={testBank ? 'Test only, no real money' : 'In your wallet right away'}
                onPress={!hasSession && !busy ? () => navigation.navigate('BankPay', { amount, currency }) : null}
              />
            )}
            {ownBank && (
              <MenuRow
                icon={Landmark}
                title="Bank transfer"
                sub="Send money from your own bank"
                onPress={!hasSession && !busy ? () => navigation.navigate('BankTransfer', { amount }) : null}
              />
            )}
            {/* Bank (ACH) has its own screen: Stripe links and verifies the account, and the
                customer accepts the debit authorization there (T034d). US accounts only. */}
            {bankAvailable && (
              <MenuRow
                icon={Landmark}
                title="Bank account (ACH)"
                sub="Up to 4 business days"
                onPress={!hasSession && !busy ? () => navigation.navigate('BankTopUp', { amount }) : null}
              />
            )}
          </Card>
        </>
      )}

      {walletLoading && !wallet ? <View style={s.loading}><Spinner /></View> : null}
    </Page>
  )
}

const s = StyleSheet.create({
  panel:       { paddingVertical: 18, gap: 8 },
  statusRow:   { flexDirection: 'row', alignItems: 'center', gap: 10 },
  statusLabel: { flex: 1, fontSize: 20, fontWeight: '700', color: colors.text },
  details:     { marginTop: 12 },
  done:        { marginTop: 24 },
  cardField:   { width: '100%', height: 52 },
  cardHint:    { marginTop: 8, marginBottom: 24 },
  retry:       { fontSize: 14, lineHeight: 20, color: colors.bad, marginBottom: 16 },
  cancel:      { marginTop: 8 },
  other:       { marginTop: 32, marginBottom: 10 },
  loading:     { paddingVertical: 12 },
})
