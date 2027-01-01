import { useCallback, useState } from 'react'
import { useNavigation } from '@react-navigation/native'
import Toast from 'react-native-toast-message'
import api from '../api/client'
import { useAuth } from '../context/AuthContext'
import AmountPage from '../components/AmountPage'
import useStepBack from '../hooks/useStepBack'
import { AmountTop, Button, Field, Page } from '../components/ui'

export default function RequestMoneyScreen() {
  const navigation = useNavigation()
  const { user } = useAuth()
  // First the amount, then the rest.
  const [step, setStep] = useState('amount')
  const backToAmount = useCallback(() => setStep('amount'), [])
  useStepBack(step === 'details', backToAmount)
  const [fromPhone, setFromPhone] = useState('')
  const [amount, setAmount] = useState('')
  const [description, setDescription] = useState('')
  const [loading, setLoading] = useState(false)

  const submit = async () => {
    if (!fromPhone) return Toast.show({ type: 'error', text1: 'Enter phone number' })
    if (!amount) return Toast.show({ type: 'error', text1: 'Enter an amount' })
    setLoading(true)
    try {
      await api.post('transfer/request', {
        from_phone: fromPhone, amount: parseFloat(amount), description,
      })
      Toast.show({ type: 'success', text1: 'Request sent!' })
      navigation.navigate('Main')
    } catch (err) {
      Toast.show({ type: 'error', text1: err.response?.data?.detail || 'Request failed' })
    } finally { setLoading(false) }
  }

  if (step === 'amount') {
    return (
      <AmountPage
        title="Request money"
        amount={amount}
        onChange={setAmount}
        currency={user?.home_currency}
        note={description}
        onNote={setDescription}
        onNext={() => setStep('details')}
        onBack={() => navigation.goBack()}
      />
    )
  }

  return (
    <Page
      title="Request money"
      onBack={backToAmount}
      hero={<AmountTop text={`${Number(amount).toLocaleString()} ${user?.home_currency || ''}`} onPress={backToAmount} />}
    >
      <Field
        label="Who should pay you?"
        placeholder="Phone number"
        keyboardType="phone-pad"
        value={fromPhone}
        onChangeText={setFromPhone}
      />
      <Button title="Send request" onPress={submit} loading={loading} />
    </Page>
  )
}
