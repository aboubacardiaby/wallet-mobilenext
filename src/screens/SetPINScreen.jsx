import { useState, useEffect } from 'react'
import { useRoute } from '@react-navigation/native'
import Toast from 'react-native-toast-message'
import { Lock } from 'lucide-react-native'
import api from '../api/client'
import { useAuth } from '../context/AuthContext'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { AuthPage, Button, PinField, SwitchRow } from '../components/ui'

const WEAK_PINS = ['0000', '1111', '2222', '3333', '4444', '5555', '6666', '7777', '8888', '9999', '1234', '4321', '1212', '1010']

export default function SetPINScreen() {
  const route = useRoute()
  const { token, user } = route.params || {}
  const { saveSession } = useAuth()
  const [pin, setPin] = useState('')
  const [confirmPin, setConfirmPin] = useState('')
  const [useBiometric, setUseBiometric] = useState(false)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    AsyncStorage.getItem('biometric_enabled').then(v => setUseBiometric(v === '1'))
  }, [])

  const bothFull = pin.length === 4 && confirmPin.length === 4
  const match = bothFull && pin === confirmPin
  const mismatch = bothFull && pin !== confirmPin
  const weak = pin.length === 4 && WEAK_PINS.includes(pin)

  const submit = async () => {
    if (pin.length !== 4) return Toast.show({ type: 'error', text1: 'PIN must be 4 digits' })
    if (WEAK_PINS.includes(pin)) return Toast.show({ type: 'error', text1: 'Choose a less common PIN' })
    if (pin !== confirmPin) return Toast.show({ type: 'error', text1: 'PINs do not match' })
    setLoading(true)
    try {
      await api.post('user/pin', { pin, confirm_pin: confirmPin }, {
        headers: { Authorization: `Bearer ${token}` },
      })
      Toast.show({ type: 'success', text1: 'PIN set successfully!' })
      await saveSession(token, user)
    } catch (err) {
      Toast.show({ type: 'error', text1: err.response?.data?.detail || 'Failed to set PIN' })
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthPage icon={Lock} title="Set your PIN" sub="Choose a 4-digit PIN to secure your wallet. You'll enter it every time you open the app.">
      <PinField
        label="PIN"
        value={pin}
        onChangeText={setPin}
        error={weak ? 'This PIN is too easy to guess' : null}
        hint="Avoid simple patterns like 1234 or 0000"
      />
      <PinField
        label="Type it again"
        value={confirmPin}
        onChangeText={setConfirmPin}
        error={mismatch ? 'PINs do not match' : null}
        hint={match ? 'PINs match' : null}
      />
      <SwitchRow
        label="Use Face ID / Fingerprint"
        sub="Unlock the app with biometrics next time"
        value={useBiometric}
        onValueChange={async (v) => { setUseBiometric(v); await AsyncStorage.setItem('biometric_enabled', v ? '1' : '0') }}
      />
      <Button title="Save PIN" onPress={submit} loading={loading} />
    </AuthPage>
  )
}
