import { useState, useEffect, useMemo } from 'react'
import { ActivityIndicator, Alert, FlatList, KeyboardAvoidingView, Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { CardField, useStripe } from '@stripe/stripe-react-native'
import Toast from 'react-native-toast-message'
import { Building2, CreditCard, Plus, Smartphone, Trash2 } from 'lucide-react-native'
import api from '../api/client'
import { useAuth } from '../context/AuthContext'
import { MOBILE_MONEY_READY, getWalletProvidersForCountry, getProviderById } from '../data/walletProviders'
import EmptyState from '../components/EmptyState'
import { Button, Card, Chip, Field, Header, Segmented, SheetHeader, SwitchRow, ui } from '../components/ui'
import { colors } from '../theme/colors'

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

// Stripe's CardField requires a publishable key; without it the native SDK crashes
// when the field mounts. Hide the card tab/add form if the key is not configured.
const STRIPE_PK = process.env.EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY

const BASE_FORM_TABS = [
  ...(STRIPE_PK ? [{ id: 'card', label: 'Card' }] : []),
  { id: 'ach',           label: 'Bank (ACH)' },
  { id: 'paypal',        label: 'PayPal' },
  { id: 'mobile_wallet', label: 'Mobile Money' },
  { id: 'apple_pay',     label: 'Apple Pay' },
  { id: 'google_pay',    label: 'Google Pay' },
]

function mapStripeBrand(brand) {
  const k = (brand || '').toLowerCase()
  if (k.includes('visa')) return 'visa'
  if (k.includes('master')) return 'mastercard'
  if (k.includes('american') || k === 'amex') return 'amex'
  if (k.includes('discover')) return 'discover'
  return 'unknown'
}

export default function PaymentMethodsScreen() {
  const insets = useSafeAreaInsets()
  const { user } = useAuth()
  const FORM_TABS = BASE_FORM_TABS
  const [methods, setMethods] = useState([])
  const [loading, setLoading] = useState(true)
  const [showAdd, setShowAdd] = useState(false)
  const [activeTab, setActiveTab] = useState(BASE_FORM_TABS[0].id)

  const load = async () => {
    try {
      const { data } = await api.get('payment-methods')
      setMethods(data.payment_methods || [])
    } catch { Toast.show({ type: 'error', text1: 'Failed to load payment methods' }) }
    finally { setLoading(false) }
  }

  useEffect(() => { load() }, [])

  const remove = (id, label) => {
    Alert.alert('Remove Method', `Remove "${label}"?`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: async () => {
        try {
          await api.delete(`/payment-methods/${id}`)
          Toast.show({ type: 'success', text1: 'Removed' })
          setMethods(m => m.filter(x => x.id !== id))
        } catch { Toast.show({ type: 'error', text1: 'Failed to remove' }) }
      }},
    ])
  }

  const setDefault = async (id) => {
    try {
      await api.put(`/payment-methods/${id}/default`)
      Toast.show({ type: 'success', text1: 'Default updated' })
      load()
    } catch { Toast.show({ type: 'error', text1: 'Failed to update' }) }
  }

  const added = () => { setShowAdd(false); load() }

  return (
    <KeyboardAvoidingView style={ui.page} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Header title="Payment methods" />
      {loading ? (
        <View style={ui.center}><ActivityIndicator size="large" color={colors.primary} /></View>
      ) : (
        <FlatList
          data={methods.filter(m => m && typeof m === 'object')}
          keyExtractor={(m, i) => String(m.id ?? i)}
          contentContainerStyle={[ui.column, { paddingTop: 16, paddingBottom: insets.bottom + 32 }]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          ItemSeparatorComponent={() => <View style={{ height: 12 }} />}
          ListHeaderComponent={showAdd ? (
            <Card style={s.form}>
              <View style={s.formHeader}><SheetHeader title="Add payment method" onClose={() => setShowAdd(false)} /></View>
              <View style={s.chips}>
                {FORM_TABS.map(t => (
                  <Chip key={t.id} label={t.label} active={activeTab === t.id} onPress={() => setActiveTab(t.id)} />
                ))}
              </View>
              {activeTab === 'card' && <AddCardForm onDone={added} />}
              {activeTab === 'ach' && <AddACHForm onDone={added} />}
              {activeTab === 'paypal' && <AddPayPalForm onDone={added} />}
              {activeTab === 'mobile_wallet' && <AddMobileWalletForm userCountry={user?.country || user?.home_country} onDone={added} />}
              {(activeTab === 'apple_pay' || activeTab === 'google_pay') && <AddDigitalWalletForm key={activeTab} type={activeTab} onDone={added} />}
            </Card>
          ) : (
            <Button title="Add payment method" icon={Plus} onPress={() => setShowAdd(true)} style={s.add} />
          )}
          ListEmptyComponent={showAdd ? null : (
            <EmptyState icon={CreditCard} title="No payment methods yet" sub="Add a card or bank account to fund your transfers" />
          )}
          renderItem={({ item: m }) => {
            const walletProvider = getProviderById(m.type)
            const Icon = m.type === 'card' ? CreditCard : m.type === 'ach' || m.type === 'bank_transfer' ? Building2 : Smartphone
            const name = String(walletProvider?.name || m.label || '')
            return (
              <Card style={s.method}>
                <View style={ui.menuIcon}><Icon size={20} color={colors.primary} /></View>
                <View style={ui.flex}>
                  <Text style={ui.menuTitle}>{name}</Text>
                  {m.type === 'card' && m.expiry_month != null && (
                    <Text style={ui.hint}>Expires {String(m.expiry_month).padStart(2, '0')}/{String(m.expiry_year || '')}</Text>
                  )}
                  {(m.fee != null || m.limit != null) && (
                    <Text style={ui.hint}>{[m.fee, m.limit].filter(x => x != null).join(' · ')}</Text>
                  )}
                  {m.is_default
                    ? <Text style={s.default}>Default</Text>
                    : (
                      <TouchableOpacity style={s.makeDefault} onPress={() => setDefault(m.id)} activeOpacity={0.7} accessibilityRole="button">
                        <Text style={ui.link}>Make default</Text>
                      </TouchableOpacity>
                    )}
                </View>
                <TouchableOpacity
                  style={[ui.iconBtn, s.trash]}
                  onPress={() => remove(m.id, String(m.label || ''))}
                  activeOpacity={0.7}
                  accessibilityRole="button"
                  accessibilityLabel={`Remove ${name}`}
                >
                  <Trash2 size={20} color={colors.textSoft} />
                </TouchableOpacity>
              </Card>
            )
          }}
        />
      )}
    </KeyboardAvoidingView>
  )
}

function AddCardForm({ onDone }) {
  const { createPaymentMethod } = useStripe()
  const [cardDetails, setCardDetails] = useState(null)
  const [name, setName] = useState('')
  const [isDefault, setIsDefault] = useState(false)
  const [saving, setSaving] = useState(false)

  const submit = async () => {
    if (!cardDetails?.complete) return Toast.show({ type: 'error', text1: 'Enter complete card details' })
    setSaving(true)
    try {
      // Card details go straight to Stripe from the device — this app's own
      // backend only ever sees the resulting token, never the PAN/CVC.
      const { paymentMethod, error } = await createPaymentMethod({
        paymentMethodType: 'Card',
        paymentMethodData: name ? { billingDetails: { name } } : undefined,
      })
      if (error) throw new Error(error.message)

      await api.post('payment-methods/card', {
        payment_method_id: paymentMethod.id,
        card_brand: mapStripeBrand(paymentMethod.Card?.brand),
        last4: paymentMethod.Card?.last4,
        expiry_month: paymentMethod.Card?.expiryMonth,
        expiry_year: paymentMethod.Card?.expiryYear,
        holder_name: name || undefined,
        set_default: isDefault,
      })
      Toast.show({ type: 'success', text1: 'Card added!' })
      onDone()
    } catch (err) {
      const detail = err.response?.data?.detail
      const msg = Array.isArray(detail)
        ? detail.map(d => d.msg || JSON.stringify(d)).join('\n')
        : typeof detail === 'string' ? detail : err.message || 'Failed to add card.'
      Alert.alert('Could Not Save Card', msg)
    } finally { setSaving(false) }
  }

  return (
    <View>
      <Text style={ui.label}>Card details</Text>
      <CardField
        postalCodeEnabled={false}
        placeholders={{ number: '1234 5678 9012 3456' }}
        style={s.cardField}
        cardStyle={CARD_FIELD_STYLE}
        onCardChange={setCardDetails}
      />
      <Field label="Name on card" value={name} onChangeText={setName} autoCapitalize="words" />
      <SwitchRow label="Use as default" value={isDefault} onValueChange={setIsDefault} />
      <Button title="Add card" onPress={submit} loading={saving} disabled={!cardDetails?.complete} />
    </View>
  )
}

function AddACHForm({ onDone }) {
  const [bankName, setBankName]           = useState('')
  const [holderName, setHolderName]       = useState('')
  const [routingNumber, setRoutingNumber] = useState('')
  const [accountNumber, setAccountNumber] = useState('')
  const [accountType, setAccountType]     = useState('checking')
  const [isDefault, setIsDefault]         = useState(false)
  const [saving, setSaving]               = useState(false)

  const submit = async () => {
    if (!bankName.trim())          return Alert.alert('Missing Field', 'Please enter the bank name.')
    if (!holderName.trim())        return Alert.alert('Missing Field', 'Please enter the account holder name.')
    if (routingNumber.length !== 9) return Alert.alert('Invalid Routing Number', 'Routing number must be exactly 9 digits.')
    if (accountNumber.length < 4)  return Alert.alert('Invalid Account Number', 'Please enter a valid account number (min 4 digits).')
    setSaving(true)
    try {
      await api.post('payment-methods/bank', {
        bank_name:      bankName.trim(),
        holder_name:    holderName.trim(),
        routing_number: routingNumber,
        account_number: accountNumber,
        account_type:   accountType,
        set_default:    isDefault,
      })
      Toast.show({ type: 'success', text1: 'Bank account added!' })
      onDone()
    } catch (err) {
      const detail = err.response?.data?.detail
      const msg = Array.isArray(detail)
        ? detail.map(d => d.msg || JSON.stringify(d)).join('\n')
        : typeof detail === 'string'
          ? detail
          : err.response?.data?.message || err.message || 'Failed to save bank account.'
      Alert.alert('Could Not Save Account', msg)
    } finally { setSaving(false) }
  }

  return (
    <View>
      <Text style={[ui.hint, s.intro]}>Link your bank account for direct ACH transfers.</Text>
      <Field label="Bank name" placeholder="Bank of America" value={bankName} onChangeText={setBankName} />
      <Field label="Account holder name" value={holderName} onChangeText={setHolderName} autoCapitalize="words" />
      <Field
        label="Routing number"
        placeholder="9 digits"
        keyboardType="number-pad"
        maxLength={9}
        value={routingNumber}
        onChangeText={v => setRoutingNumber(v.replace(/\D/g, '').slice(0, 9))}
      />
      <Field
        label="Account number"
        keyboardType="number-pad"
        value={accountNumber}
        onChangeText={v => setAccountNumber(v.replace(/\D/g, ''))}
      />
      <Segmented
        options={[{ id: 'checking', label: 'Checking' }, { id: 'savings', label: 'Savings' }]}
        value={accountType}
        onChange={setAccountType}
      />
      <SwitchRow label="Use as default" value={isDefault} onValueChange={setIsDefault} />
      <Button title="Add bank account" onPress={submit} loading={saving} />
    </View>
  )
}

function AddPayPalForm({ onDone }) {
  const [email, setEmail] = useState('')
  const [isDefault, setIsDefault] = useState(false)
  const [saving, setSaving] = useState(false)

  const submit = async () => {
    setSaving(true)
    try {
      await api.post('payment-methods/paypal', { email, set_default: isDefault })
      Toast.show({ type: 'success', text1: 'PayPal added!' })
      onDone()
    } catch (err) {
      Toast.show({ type: 'error', text1: err.response?.data?.detail || 'Failed' })
    } finally { setSaving(false) }
  }

  return (
    <View>
      <Text style={[ui.hint, s.intro]}>Link your PayPal account to send money instantly.</Text>
      <Field label="PayPal email" placeholder="you@example.com" keyboardType="email-address" autoCapitalize="none" value={email} onChangeText={setEmail} />
      <SwitchRow label="Use as default" value={isDefault} onValueChange={setIsDefault} />
      <Button title="Link PayPal" onPress={submit} loading={saving} />
    </View>
  )
}

function AddDigitalWalletForm({ type, onDone }) {
  const [isDefault, setIsDefault] = useState(false)
  const [saving, setSaving] = useState(false)
  const label = type === 'apple_pay' ? 'Apple Pay' : 'Google Pay'

  const submit = async () => {
    setSaving(true)
    try {
      await api.post('payment-methods/digital-wallet', { type, set_default: isDefault })
      Toast.show({ type: 'success', text1: `${label} added!` })
      onDone()
    } catch (err) {
      Toast.show({ type: 'error', text1: err.response?.data?.detail || 'Failed' })
    } finally { setSaving(false) }
  }

  return (
    <View>
      <Text style={[ui.hint, s.intro]}>
        {type === 'apple_pay' ? 'Use Face ID / Touch ID for fast, secure payments.' : 'Pay with your Google account securely.'}
      </Text>
      <SwitchRow label="Use as default" value={isDefault} onValueChange={setIsDefault} />
      <Button title={`Add ${label}`} onPress={submit} loading={saving} />
    </View>
  )
}

function AddMobileWalletForm({ userCountry, onDone }) {
  const [providerId, setProviderId] = useState('')
  const [accountNumber, setAccountNumber] = useState('')
  const [isDefault, setIsDefault] = useState(false)
  const [saving, setSaving] = useState(false)

  const providers = useMemo(() => getWalletProvidersForCountry(userCountry), [userCountry])
  const displayCountry = useMemo(() => {
    const raw = userCountry && typeof userCountry === 'string' ? userCountry : 'your country'
    return raw.trim() || 'your country'
  }, [userCountry])

  useEffect(() => {
    if (providers.length && !providerId) setProviderId(providers[0].id)
  }, [providers, providerId])

  const submit = async () => {
    const provider = getProviderById(providerId)
    if (!provider) return Toast.show({ type: 'error', text1: 'Select a mobile wallet provider' })
    if (!MOBILE_MONEY_READY) return Toast.show({ type: 'info', text1: 'Mobile Money is coming soon' })
    setSaving(true)
    try {
      await api.post(provider.paymentEndpoint, {
        type: provider.id,
        account_number: accountNumber.trim() || undefined,
        set_default: isDefault,
      })
      Toast.show({ type: 'success', text1: `${provider.name} linked!` })
      onDone()
    } catch (err) {
      Toast.show({ type: 'error', text1: err.response?.data?.detail || 'Failed to link wallet' })
    } finally { setSaving(false) }
  }

  if (!providers.length) {
    return <Text style={[ui.body, s.intro]}>No mobile money providers are available in {displayCountry} yet.</Text>
  }

  return (
    <View>
      {!MOBILE_MONEY_READY && <Text style={[ui.hint, s.intro]}>Mobile Money is coming soon.</Text>}
      <Text style={ui.label}>Provider</Text>
      <View style={s.chips}>
        {providers.map(p => (
          <Chip key={p.id} label={p.name} active={providerId === p.id} onPress={() => setProviderId(p.id)} />
        ))}
      </View>
      <Field label="Account or phone number (optional)" value={accountNumber} onChangeText={setAccountNumber} />
      <SwitchRow label="Use as default" value={isDefault} onValueChange={setIsDefault} />
      <Button title="Link wallet" onPress={submit} loading={saving} disabled={!MOBILE_MONEY_READY} />
    </View>
  )
}

const s = StyleSheet.create({
  add:         { marginBottom: 20 },
  form:        { paddingBottom: 16, marginBottom: 20 },
  formHeader:  { marginLeft: -20, marginRight: -12, marginBottom: 8 },
  chips:       { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 20 },
  intro:       { marginBottom: 16 },
  cardField:   { width: '100%', height: 52, marginBottom: 16 },
  method:      { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 16 },
  default:     { fontSize: 13, fontWeight: '600', color: colors.good, marginTop: 4 },
  // Easy to tap, without making the card taller at the bottom.
  makeDefault: { alignSelf: 'flex-start', minHeight: 36, marginBottom: -8, justifyContent: 'center' },
  trash:       { marginRight: -12 },
})
