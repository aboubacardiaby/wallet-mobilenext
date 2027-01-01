import { useEffect, useRef, useState } from 'react'
import { StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native'
import { useNavigation } from '@react-navigation/native'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { ChevronDown } from 'lucide-react-native'
import { Haptics } from '../utils/haptics'
import { groupDigits, onlyDigits, phoneError } from '../utils/phone'
import api from '../api/client'
import useCountries from '../hooks/useCountries'
import PickerModal from '../components/PickerModal'
import PadPage, { PadButton, pad, padInput } from '../components/PadPage'
import { colors } from '../theme/colors'

// People in Africa mostly receive money, people abroad mostly send it.
const AFRICA = [
  'DZ', 'AO', 'BJ', 'BW', 'BF', 'BI', 'CV', 'CM', 'CF', 'TD', 'KM', 'CG', 'CD', 'CI', 'DJ', 'EG', 'GQ', 'ER',
  'SZ', 'ET', 'GA', 'GM', 'GH', 'GN', 'GW', 'KE', 'LS', 'LR', 'LY', 'MG', 'MW', 'ML', 'MR', 'MU', 'MA', 'MZ',
  'NA', 'NE', 'NG', 'RW', 'ST', 'SN', 'SC', 'SL', 'SO', 'ZA', 'SS', 'SD', 'TZ', 'TG', 'TN', 'UG', 'ZM', 'ZW',
]
const LAST_COUNTRY = 'last_country'
const CODE_STAYS_VALID = 4 * 60 * 1000

// One page for everybody: a number with an account goes to the PIN, a new one to registration.
export default function LoginScreen() {
  const navigation = useNavigation()
  const { countries } = useCountries()
  const [code, setCode] = useState('GM')
  const [phone, setPhone] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const sent = useRef(null) // the last new number that got a code, and when

  useEffect(() => {
    AsyncStorage.getItem(LAST_COUNTRY).then(saved => { if (saved) setCode(saved) })
  }, [])

  const country = countries.find(c => c.code === code) || countries[0]

  const fail = (text) => { setError(text); Haptics.error() }

  const submit = async () => {
    const problem = phoneError(phone, country)
    if (problem) return fail(problem)

    const phone_number = country.dial + onlyDigits(phone)
    const register = () => navigation.navigate('Register', {
      phone_number,
      country_code: country.dial,
      user_type: AFRICA.includes(country.code) ? 'receiver' : 'sender',
      home_currency: country.currency,
      home_country: country.name,
      sent_at: sent.current.at,
    })
    // Coming back with the same number must not send a second SMS.
    if (sent.current?.phone === phone_number && Date.now() - sent.current.at < CODE_STAYS_VALID) return register()

    setLoading(true)
    setError('')
    AsyncStorage.setItem(LAST_COUNTRY, country.code)
    try {
      // The server sends a code to a new number and answers 409 when the number has an account.
      await api.post('auth/register', { phone_number, country_code: country.dial, full_name: '' })
      sent.current = { phone: phone_number, at: Date.now() }
      register()
    } catch (err) {
      if (err.response?.status === 409) return navigation.navigate('EnterPIN', { phone_number })
      const detail = err.response?.data?.detail
      fail(!err.response ? 'Could not connect. Check your internet and try again.'
        : typeof detail === 'string' ? detail : 'Something went wrong. Try again.')
    } finally {
      setLoading(false)
    }
  }

  const press = (key) => {
    setError('')
    setPhone(p => groupDigits(key === 'back' ? onlyDigits(p).slice(0, -1) : onlyDigits(p) + key))
  }

  return (
    <PadPage
      title="Enter your number"
      sub="We sign you in, or help you create an account"
      error={error}
      busy={loading}
      onBack={() => navigation.navigate('Onboarding')}
      onKey={press}
      below={<PadButton title="Continue" onPress={submit} disabled={!phone || loading} />}
    >
      <View style={pad.box}>
        <PickerModal
          value={country.name}
          onChange={c => { setCode(c.code); setError('') }}
          options={countries}
          placeholder="Country"
          subField="dial"
          renderLeading={c => <Text style={s.listFlag}>{c.flag}</Text>}
          renderTrigger={(_, open) => (
            <TouchableOpacity style={s.country} onPress={open} activeOpacity={0.7} accessibilityRole="button" accessibilityLabel={`Country: ${country.name}, ${country.dial}. Change`}>
              <Text style={s.flag}>{country.flag}</Text>
              <Text style={s.dial}>{country.dial}</Text>
              <ChevronDown size={16} color={colors.onDark} />
            </TouchableOpacity>
          )}
        />
        <TextInput
          {...padInput}
          style={pad.text}
          placeholder="Phone number"
          placeholderTextColor={colors.onDarkSoft}
          selectionColor={colors.onDark}
          accessibilityLabel="Phone number"
          autoComplete="off"
          value={phone}
          onChangeText={v => { setPhone(groupDigits(v)); setError('') }}
          onSubmitEditing={submit}
          editable={!loading}
          autoFocus
        />
      </View>
    </PadPage>
  )
}

const s = StyleSheet.create({
  country:  { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'stretch', paddingLeft: 16, paddingRight: 12, borderRightWidth: 1, borderRightColor: 'rgba(255,255,255,0.28)' },
  flag:     { fontSize: 18, color: colors.onDark },
  listFlag: { fontSize: 18, width: 26, textAlign: 'center', color: colors.text },
  dial:     { fontSize: 20, fontWeight: '600', color: colors.onDark, fontVariant: ['tabular-nums'] },
})
