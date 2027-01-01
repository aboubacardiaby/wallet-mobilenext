import { useState, useEffect } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { useNavigation } from '@react-navigation/native'
import Toast from 'react-native-toast-message'
import { Wallet } from 'lucide-react-native'
import { Haptics } from '../utils/haptics'
import api from '../api/client'
import { useAuth } from '../context/AuthContext'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { AuthPage, Button, Field, PinField, SwitchRow, ui } from '../components/ui'
import { colors } from '../theme/colors'

export default function LoginScreen() {
  const navigation = useNavigation()
  const { saveSession } = useAuth()

  const [dialCode, setDialCode] = useState('')
  const [phone, setPhone] = useState('')
  const [pin, setPin] = useState('')
  const [errors, setErrors] = useState({ phone: '', pin: '' })
  const [useBiometric, setUseBiometric] = useState(false)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    AsyncStorage.getItem('biometric_enabled').then(v => setUseBiometric(v === '1'))
  }, [])

  const submit = async () => {
    const nextErrors = { phone: '', pin: '' }
    if (!dialCode.trim()) nextErrors.phone = 'Enter a dial code'
    else if (!dialCode.startsWith('+')) nextErrors.phone = 'Use a dial code like +221'
    else if (!phone.trim()) nextErrors.phone = 'Enter your phone number'

    if (!pin.trim()) nextErrors.pin = 'Enter your 4-digit PIN'
    else if (pin.length !== 4) nextErrors.pin = 'PIN must be 4 digits'

    setErrors(nextErrors)
    if (nextErrors.phone || nextErrors.pin) {
      Haptics.error()
      return
    }

    setLoading(true)
    const fullPhone = (dialCode + phone).replace(/\s/g, '')
    try {
      const { data } = await api.post('auth/login', { phone_number: fullPhone, pin: String(pin) })
      await saveSession(data.token, data.user)
      Haptics.success()
      Toast.show({ type: 'success', text1: 'Welcome back!' })
    } catch (err) {
      Haptics.error()
      Toast.show({ type: 'error', text1: err.response?.data?.detail || 'Login failed' })
    } finally {
      setLoading(false)
    }
  }

  const clearError = (field) => {
    if (errors[field]) setErrors(prev => ({ ...prev, [field]: '' }))
  }

  return (
    <AuthPage icon={Wallet} title="Kalipeh" sub="Sign in to your account">
      <Text style={ui.label}>Phone number</Text>
      <View style={s.phoneRow}>
        <Field
          style={s.dial}
          value={dialCode}
          onChangeText={v => {
            setDialCode(v.startsWith('+') ? v : '+' + v.replace(/\D/g, ''))
            clearError('phone')
          }}
          keyboardType="phone-pad"
          maxLength={5}
          placeholder="+221"
          accessibilityLabel="Country code"
          error={!!errors.phone}
        />
        <Field
          style={s.phone}
          placeholder="700 000 000"
          keyboardType="phone-pad"
          value={phone}
          onChangeText={v => { setPhone(v); clearError('phone') }}
          autoCorrect={false}
          accessibilityLabel="Phone number"
          error={!!errors.phone}
        />
      </View>
      {errors.phone
        ? <Text style={[ui.errorText, s.underPhone]}>{errors.phone}</Text>
        : <Text style={[ui.hint, s.underPhone]}>Country code, then your number</Text>}

      <PinField
        label="PIN"
        value={pin}
        onChangeText={v => { setPin(v); clearError('pin') }}
        error={errors.pin}
      />

      <SwitchRow
        label="Use Face ID / Fingerprint"
        value={useBiometric}
        onValueChange={async (v) => { setUseBiometric(v); await AsyncStorage.setItem('biometric_enabled', v ? '1' : '0') }}
        style={s.biometric}
      />

      <Button title="Sign in" onPress={submit} loading={loading} />
      <Button title="Forgot PIN?" kind="text" onPress={() => Toast.show({ type: 'info', text1: 'Contact support to reset your PIN' })} style={s.forgot} />
      <View style={s.divider} />
      <Button title="Create an account" kind="secondary" onPress={() => navigation.navigate('Register')} />
    </AuthPage>
  )
}

const s = StyleSheet.create({
  phoneRow:   { flexDirection: 'row', gap: 8 },
  dial:       { width: 84, marginBottom: 0 },
  phone:      { flex: 1, minWidth: 0, marginBottom: 0 },
  underPhone: { marginTop: 6, marginBottom: 16 },
  biometric:  { marginTop: -4 },
  forgot:     { marginTop: 4 },
  divider:    { height: 1, backgroundColor: colors.line, marginTop: 12, marginBottom: 20 },
})
