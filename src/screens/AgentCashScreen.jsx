import { useCallback, useEffect, useState } from 'react'
import { Alert, Text } from 'react-native'
import { useRoute } from '@react-navigation/native'
import Toast from 'react-native-toast-message'
import api from '../api/client'
import { Button, Card, Field, Page, Row, Segmented, ui } from '../components/ui'

const KINDS = {
  in: {
    intro: 'Count the customer\'s cash first. Keep it only after you see "Confirmed".',
    endpoint: 'cash/in/confirm',
    done: sum => `Keep the ${sum} in cash. The money is in the customer's wallet.`,
    stop: 'Give the cash back',
  },
  out: {
    intro: 'Enter the customer\'s details first. Hand over the cash only after you see "Confirmed".',
    endpoint: 'cash/out/confirm',
    done: sum => `Give the customer ${sum} in cash.`,
    stop: 'Do not give cash',
  },
}
const OPTIONS = [{ id: 'in', label: 'Cash In' }, { id: 'out', label: 'Cash Out' }]

// For agents: take or give cash after entering the customer's code.
export default function AgentCashScreen() {
  const route = useRoute()
  const [type, setType] = useState(route.params?.type === 'out' ? 'out' : 'in')
  const [phone, setPhone] = useState('')
  const [cash, setCash] = useState('')
  const [code, setCode] = useState('')
  const [loading, setLoading] = useState(false)
  const [agent, setAgent] = useState(null)
  const kind = KINDS[type]

  const loadAgent = useCallback(() => {
    api.get('cash/agent').then(({ data }) => setAgent(data)).catch(() => {})
  }, [])
  useEffect(loadAgent, [loadAgent])

  const change = (next) => { setType(next); setCode('') }

  const submit = async () => {
    if (!phone.trim()) return Toast.show({ type: 'error', text1: "Enter the customer's phone number" })
    if (type === 'in' && !(Number(cash) > 0)) return Toast.show({ type: 'error', text1: 'Enter the cash you counted' })
    if (code.length !== 6) return Toast.show({ type: 'error', text1: 'Enter the 6-digit code' })
    setLoading(true)
    try {
      const { data } = await api.post(kind.endpoint, {
        customer_phone: phone, code, ...(type === 'in' ? { amount: cash } : {}), // the server checks it is the amount the customer asked for
      })
      setPhone('')
      setCash('')
      Alert.alert('Confirmed', kind.done(`${Number(data.amount).toLocaleString()} ${data.currency}`))
      loadAgent()
    } catch (err) {
      const detail = err.response?.data?.detail
      if (err.response) Alert.alert(kind.stop, typeof detail === 'string' ? detail : 'Not confirmed. Please try again.')
      // Without an answer it may have gone through, so neither side should act yet.
      else Alert.alert('No answer yet', "Ask the customer to check their wallet before you take or give any cash.")
    } finally {
      setCode('')
      setLoading(false)
    }
  }

  return (
    <Page title="Agent">
      <Segmented options={OPTIONS} value={type} onChange={change} />
      <Text style={[ui.body, { marginBottom: 20 }]}>{kind.intro}</Text>
      <Field
        label="Customer phone"
        placeholder="Phone number with country code"
        keyboardType="phone-pad"
        autoComplete="off"
        value={phone}
        onChangeText={setPhone}
      />
      {type === 'in' && (
        <Field
          label="Cash you counted"
          placeholder={agent?.currency ? `Amount in ${agent.currency}` : 'Amount'}
          keyboardType="decimal-pad"
          autoComplete="off"
          value={cash}
          onChangeText={v => setCash(v.replace(/[^\d.]/g, ''))}
        />
      )}
      <Field
        label="Customer's code"
        placeholder="6-digit code"
        keyboardType="number-pad"
        autoComplete="off"
        maxLength={6}
        value={code}
        onChangeText={v => setCode(v.replace(/\D/g, ''))}
        inputStyle={code ? ui.pin : null}
      />
      <Button title="Confirm" onPress={submit} loading={loading} />
      {type === 'in' && agent?.is_agent && (
        <Card style={{ marginTop: 20 }}>
          <Row
            first
            label="Your agent balance"
            value={agent.currency ? `${Number(agent.balance).toLocaleString()} ${agent.currency}` : 'Not set up yet. Ask Kalipeh.'}
          />
        </Card>
      )}
    </Page>
  )
}
