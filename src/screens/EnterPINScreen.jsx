import { useEffect, useState } from 'react'
import { useNavigation, useRoute } from '@react-navigation/native'
import Toast from 'react-native-toast-message'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { Haptics } from '../utils/haptics'
import api from '../api/client'
import { useAuth } from '../context/AuthContext'
import PinPad from '../components/PinPad'
import { PadLink } from '../components/PadPage'
import { SwitchRow } from '../components/ui'

// Shown only for a number that has an account.
export default function EnterPINScreen() {
  const navigation = useNavigation()
  const { phone_number } = useRoute().params || {}
  const { saveSession } = useAuth()
  const [tries, setTries] = useState(0)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [useBiometric, setUseBiometric] = useState(false)

  useEffect(() => {
    if (!phone_number) navigation.navigate('Login')
    AsyncStorage.getItem('biometric_enabled').then(v => setUseBiometric(v === '1'))
  }, [navigation, phone_number])

  const signIn = async (pin) => {
    setLoading(true)
    setError('')
    try {
      const { data } = await api.post('auth/login', { phone_number, pin })
      await saveSession(data.token, data.user)
      Haptics.success()
      Toast.show({ type: 'success', text1: 'You are signed in', visibilityTime: 2000 })
    } catch (err) {
      Haptics.error()
      const detail = err.response?.data?.detail
      setError(!err.response ? 'Could not connect. Check your internet and try again.'
        : err.response.status === 401 ? 'Wrong PIN. Your account locks after 3 wrong tries.'
          : typeof detail === 'string' ? detail : 'Could not sign in. Try again.')
      setTries(n => n + 1)
      setLoading(false)
    }
  }

  return (
    <PinPad
      key={tries}
      title="Enter your PIN"
      sub={phone_number}
      error={error}
      busy={loading}
      onDone={signIn}
      onBack={() => navigation.navigate('Login')}
    >
      <SwitchRow
        onDark
        label="Use Face ID / Fingerprint"
        value={useBiometric}
        onValueChange={async (v) => { setUseBiometric(v); await AsyncStorage.setItem('biometric_enabled', v ? '1' : '0') }}
      />
      <PadLink title="Forgot PIN?" onPress={() => Toast.show({ type: 'info', text1: 'Contact support to reset your PIN' })} />
    </PinPad>
  )
}
