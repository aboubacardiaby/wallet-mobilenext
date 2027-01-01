import { useState } from 'react'
import { Alert, Text } from 'react-native'
import Toast from 'react-native-toast-message'
import api from '../api/client'
import { Button, Field, Page, ui } from '../components/ui'

// For agents: enter the customer's code, then hand over the cash.
export default function AgentCashOutScreen() {
  const [phone, setPhone] = useState('')
  const [code, setCode] = useState('')
  const [loading, setLoading] = useState(false)

  const submit = async () => {
    if (!phone.trim()) return Toast.show({ type: 'error', text1: "Enter the customer's phone number" })
    if (code.length !== 6) return Toast.show({ type: 'error', text1: 'Enter the 6-digit code' })
    setLoading(true)
    try {
      const { data } = await api.post('cash/out/confirm', { customer_phone: phone, code })
      setPhone('')
      Alert.alert('Confirmed', `Give the customer ${Number(data.amount).toLocaleString()} ${data.currency} in cash.`)
    } catch (err) {
      const detail = err.response?.data?.detail
      Alert.alert('Do not give cash', typeof detail === 'string' ? detail : 'Not confirmed. Check your connection and the customer\'s history before trying again.')
    } finally {
      setCode('')
      setLoading(false)
    }
  }

  return (
    <Page title="Confirm Cash Out">
      <Text style={[ui.body, { marginBottom: 20 }]}>
        Enter the customer's details first. Hand over the cash only after you see "Confirmed".
      </Text>
      <Field
        label="Customer phone"
        placeholder="Phone number"
        keyboardType="phone-pad"
        value={phone}
        onChangeText={setPhone}
      />
      <Field
        label="Customer's code"
        placeholder="6-digit code"
        keyboardType="number-pad"
        maxLength={6}
        value={code}
        onChangeText={v => setCode(v.replace(/\D/g, ''))}
        inputStyle={code ? ui.pin : null}
      />
      <Button title="Confirm" onPress={submit} loading={loading} />
    </Page>
  )
}
