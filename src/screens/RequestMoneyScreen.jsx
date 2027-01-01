import { useState } from 'react'
import { Text } from 'react-native'
import { useNavigation } from '@react-navigation/native'
import Toast from 'react-native-toast-message'
import api from '../api/client'
import { useAuth } from '../context/AuthContext'
import { AmountHero, Button, Field, Page, ui } from '../components/ui'

export default function RequestMoneyScreen() {
  const navigation = useNavigation()
  const { user } = useAuth()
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

  return (
    <Page
      hero={<AmountHero value={amount} onChangeText={setAmount} currency={user?.home_currency} />}
      title="Request money">
      <Field
        label="Who should pay you?"
        placeholder="Phone number"
        keyboardType="phone-pad"
        value={fromPhone}
        onChangeText={setFromPhone}
      />
      <Field
        label="Reason (optional)"
        placeholder="Rent, groceries…"
        value={description}
        onChangeText={setDescription}
      />
      <Button title="Send request" onPress={submit} loading={loading} />
    </Page>
  )
}
