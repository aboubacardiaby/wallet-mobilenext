import { useState } from 'react'
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { useNavigation } from '@react-navigation/native'
import Toast from 'react-native-toast-message'
import { ArrowDownLeft, ArrowUpRight, Globe, Search } from 'lucide-react-native'
import api from '../api/client'
import useCountries from '../hooks/useCountries'
import { AuthPage, Button, Card, Field, MenuRow, Page, Steps, ui } from '../components/ui'
import { colors } from '../theme/colors'

// ISO codes curated per role — the country *data* (name/flag/dial/currency)
// now comes from useCountries(); these lists just define which of those
// countries are offered to senders (North America/Europe) vs receivers (Africa).
const SENDER_CODES = ['US', 'CA', 'FR', 'GB', 'DE', 'ES', 'IT', 'PT', 'CH', 'BE']
const RECEIVER_CODES = [
  'SN', 'CI', 'ML', 'GN', 'BF', 'NE', 'TG', 'BJ', 'CM', 'MR',
  'GM', 'GW', 'NG', 'GH', 'MA', 'KE', 'ZA', 'EG', 'ET', 'CD',
]

const REGION_CURRENCY = {
  US: 'USD', CA: 'CAD', GB: 'GBP', CH: 'CHF',
  FR: 'EUR', DE: 'EUR', ES: 'EUR', IT: 'EUR', PT: 'EUR',
  BE: 'EUR', NL: 'EUR', AT: 'EUR', FI: 'EUR', IE: 'EUR',
  LU: 'EUR', SE: 'SEK', NO: 'NOK',
}

function getDeviceCountry(countryList) {
  try {
    const locale = Intl.DateTimeFormat().resolvedOptions().locale
    const parts = locale.split('-')
    const region = parts.reverse().find(p => /^[A-Z]{2}$/.test(p))
    if (!region) return null
    const currency = REGION_CURRENCY[region]
    if (!currency) return null
    return countryList.find(c => c.currency === currency) || null
  } catch {
    return null
  }
}

function formatPhone(value) {
  const digits = value.replace(/\D/g, '')
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, ' ')
}

export default function RegisterScreen() {
  const navigation = useNavigation()
  const [step, setStep] = useState(0)
  const [userType, setUserType] = useState(null)
  const [selectedCountry, setSelectedCountry] = useState(null)
  const [fullName, setFullName] = useState('')
  const [phoneNumber, setPhoneNumber] = useState('')
  const [countryQuery, setCountryQuery] = useState('')
  const [errors, setErrors] = useState({ fullName: '', phoneNumber: '' })
  const [loading, setLoading] = useState(false)
  const { countries: allCountries } = useCountries()

  const senderCountries = SENDER_CODES.map(code => allCountries.find(c => c.code === code)).filter(Boolean)
  const receiverCountries = RECEIVER_CODES.map(code => allCountries.find(c => c.code === code)).filter(Boolean)
  const countries = userType === 'sender' ? senderCountries : receiverCountries

  const filteredCountries = countryQuery.trim()
    ? countries.filter(c =>
        c.name.toLowerCase().includes(countryQuery.toLowerCase()) ||
        c.dial.includes(countryQuery)
      )
    : countries

  const clearError = (field) => {
    if (errors[field]) setErrors(prev => ({ ...prev, [field]: '' }))
  }

  const submit = async () => {
    const nextErrors = { fullName: '', phoneNumber: '' }
    if (!fullName.trim()) nextErrors.fullName = 'Enter your full name'

    const rawPhone = phoneNumber.replace(/\D/g, '')
    if (!rawPhone) nextErrors.phoneNumber = 'Enter your phone number'
    else if (rawPhone.length < 7) nextErrors.phoneNumber = 'Phone number is too short'

    setErrors(nextErrors)
    if (nextErrors.fullName || nextErrors.phoneNumber) return

    setLoading(true)
    try {
      const phone = (selectedCountry.dial + phoneNumber).replace(/\s/g, '')
      await api.post('auth/register', {
        phone_number: phone,
        country_code: selectedCountry.dial,
        full_name: fullName,
      })
      Toast.show({ type: 'success', text1: 'OTP sent!' })
      navigation.navigate('VerifyOTP', {
        phone_number: phone,
        country_code: selectedCountry.dial,
        full_name: fullName,
        user_type: userType,
        home_currency: selectedCountry.currency,
        home_country: selectedCountry.name,
      })
    } catch (err) {
      Toast.show({ type: 'error', text1: err.response?.data?.detail || 'Registration failed' })
    } finally {
      setLoading(false)
    }
  }

  // ── Step 0: Role selection ─────────────────────────────────────────────────
  if (step === 0) {
    return (
      <AuthPage icon={Globe} title="Create account" sub="How will you use Kalipeh?">
        <Card style={s.roles}>
          <MenuRow
            first
            icon={ArrowUpRight}
            title="I'm sending money"
            sub="I live abroad and send money to Africa"
            onPress={() => {
              setUserType('sender')
              const detected = getDeviceCountry(senderCountries)
              if (detected) setSelectedCountry(detected)
              setCountryQuery('')
              setStep(1)
            }}
          />
          <MenuRow
            icon={ArrowDownLeft}
            title="I'm receiving money"
            sub="I live in Africa and receive money"
            onPress={() => { setUserType('receiver'); setCountryQuery(''); setStep(1) }}
          />
        </Card>
        <Button title="I already have an account" kind="text" onPress={() => navigation.navigate('Login')} />
      </AuthPage>
    )
  }

  // ── Step 1: Country selection ──────────────────────────────────────────────
  if (step === 1) {
    return (
      <Page key="country" title="Create account" onBack={() => setStep(0)}>
        <Steps step={2} total={3} label="Where do you live?" />
        <Field
          placeholder="Search country or dial code"
          value={countryQuery}
          onChangeText={setCountryQuery}
          autoCorrect={false}
          left={<Search size={18} color={colors.textSoft} />}
        />
        {filteredCountries.length === 0 ? (
          <Text style={[ui.body, s.none]}>No countries found</Text>
        ) : (
          <Card>
            {filteredCountries.map((c, i) => (
              <TouchableOpacity
                key={c.name}
                style={[s.country, i > 0 && ui.line]}
                onPress={() => { setSelectedCountry(c); setPhoneNumber(''); setStep(2) }}
                activeOpacity={0.7}
                accessibilityRole="button"
              >
                <Text style={s.flag}>{c.flag}</Text>
                <Text style={[ui.menuTitle, ui.flex]}>{c.name}</Text>
                <Text style={ui.hint}>{c.dial}</Text>
              </TouchableOpacity>
            ))}
          </Card>
        )}
      </Page>
    )
  }

  // ── Step 2: Name + Phone ───────────────────────────────────────────────────
  return (
    <Page key="details" title="Create account" onBack={() => setStep(1)}>
      <Steps step={3} total={3} label="Your details" />
      <Field
        label="Full name"
        value={fullName}
        onChangeText={v => { setFullName(v); clearError('fullName') }}
        autoCapitalize="words"
        error={errors.fullName}
      />
      <Field
        label="Phone number"
        placeholder="770 000 000"
        keyboardType="phone-pad"
        value={phoneNumber}
        onChangeText={v => { setPhoneNumber(formatPhone(v)); clearError('phoneNumber') }}
        left={<Text style={s.dial}>{selectedCountry?.flag} {selectedCountry?.dial}</Text>}
        error={errors.phoneNumber}
        hint="We will send a code to this number"
      />
      <Button title="Send code" onPress={submit} loading={loading} style={s.send} />
      <Button title="I already have an account" kind="text" onPress={() => navigation.navigate('Login')} style={s.have} />
    </Page>
  )
}

const s = StyleSheet.create({
  roles:   { marginBottom: 16 },
  none:    { textAlign: 'center', paddingVertical: 24 },
  country: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56 },
  flag:    { fontSize: 22, width: 30, textAlign: 'center' },
  dial:    { fontSize: 16, fontWeight: '600', color: colors.text },
  send:    { marginTop: 8 },
  have:    { marginTop: 8 },
})
