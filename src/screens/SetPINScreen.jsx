import { useState, useEffect } from 'react'
import { useRoute } from '@react-navigation/native'
import Toast from 'react-native-toast-message'
import api from '../api/client'
import { useAuth } from '../context/AuthContext'
import AsyncStorage from '@react-native-async-storage/async-storage'
import PinPad from '../components/PinPad'
import { SwitchRow } from '../components/ui'

const WEAK_PINS = ['0000', '1111', '2222', '3333', '4444', '5555', '6666', '7777', '8888', '9999', '1234', '4321', '1212', '1010']

export default function SetPINScreen() {
  const route = useRoute()
  const { token, user } = route.params || {}
  const { saveSession } = useAuth()
  const [first, setFirst] = useState('') // the PIN from the first round
  const [round, setRound] = useState(0)
  const [error, setError] = useState('')
  const [useBiometric, setUseBiometric] = useState(false)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    AsyncStorage.getItem('biometric_enabled').then(v => setUseBiometric(v === '1'))
  }, [])

  const again = (nextFirst, text) => {
    setFirst(nextFirst)
    setError(text)
    setRound(n => n + 1)
  }

  const onDone = async (pin) => {
    if (WEAK_PINS.includes(pin)) return again('', 'This PIN is too easy to guess. Choose another one.')
    if (!first) return again(pin, '')
    if (pin !== first) return again('', 'The PINs do not match. Start again.')
    setLoading(true)
    try {
      await api.post('user/pin', { pin: first, confirm_pin: pin }, {
        headers: { Authorization: `Bearer ${token}` },
      })
      Toast.show({ type: 'success', text1: 'PIN set successfully!' })
      await saveSession(token, user)
    } catch (err) {
      const detail = err.response?.data?.detail
      again('', typeof detail === 'string' ? detail : 'Failed to set PIN')
      setLoading(false)
    }
  }

  return (
    <PinPad
      key={round}
      title={first ? 'Type it again' : 'Set your PIN'}
      sub={first ? 'Enter the same 4 digits' : "Choose 4 digits to secure your wallet. Avoid simple ones like 1234."}
      error={error}
      busy={loading}
      onDone={onDone}
      onBack={first ? () => again('', '') : undefined}
    >
      <SwitchRow
        onDark
        label="Use Face ID / Fingerprint"
        value={useBiometric}
        onValueChange={async (v) => { setUseBiometric(v); await AsyncStorage.setItem('biometric_enabled', v ? '1' : '0') }}
      />
    </PinPad>
  )
}
