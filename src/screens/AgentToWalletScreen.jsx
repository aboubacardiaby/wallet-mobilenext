import { useCallback, useRef, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { useNavigation } from '@react-navigation/native'
import Toast from 'react-native-toast-message'
import api from '../api/client'
import AmountPage from '../components/AmountPage'
import PinDialog from '../components/PinDialog'
import { ui } from '../components/ui'
import useRemembered from '../hooks/useRemembered'
import { newId } from '../utils/newId'

const money = (value, currency) => `${Number(value).toLocaleString(undefined, { maximumFractionDigits: 2 })} ${currency}`

// For agents: from the agent balance to their own wallet, to use it like any other money.
export default function AgentToWalletScreen() {
  const navigation = useNavigation()
  const [agent, setAgent] = useRemembered('agent', null)
  const [amount, setAmount] = useState('')
  const [asking, setAsking] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const attempt = useRef({}) // the same try keeps its id, so a lost answer never moves the money twice
  const close = useCallback(() => setAsking(false), [])

  const balance = Number(agent?.balance || 0)
  const currency = agent?.currency || ''
  const tooMuch = Number(amount) > balance

  const move = async (pin) => {
    setError('')
    setBusy(true)
    if (attempt.current.amount !== amount) attempt.current = { amount, id: newId() }
    try {
      const { data } = await api.post('cash/agent/to-wallet', { amount: Number(amount), pin, request_id: attempt.current.id })
      setAgent(old => ({ ...old, balance: Number(old.balance) - data.amount }))
      Toast.show({ type: 'success', text1: `${money(data.amount, data.currency)} is now in your wallet` })
      navigation.goBack()
    } catch (err) {
      const detail = err.response?.data?.detail
      setError(typeof detail === 'string' ? detail : 'Check your internet, then try again.')
    } finally { setBusy(false) }
  }

  return (
    <View style={s.page}>
      <AmountPage
        title="Move to my wallet"
        amount={amount}
        onChange={setAmount}
        currency={currency}
        balance={`Agent balance ${money(balance, currency)}`}
        hint={tooMuch ? 'This is more than your agent balance' : 'No fee'}
        canGoOn={Number(amount) > 0 && !tooMuch}
        button="Move money"
        onNext={() => { setError(''); setAsking(true) }}
        onBack={() => navigation.goBack()}
      />
      <PinDialog
        visible={asking}
        sub={`To move ${money(amount || 0, currency)} to your wallet`}
        error={error}
        busy={busy}
        onConfirm={move}
        onClose={close}
      />
    </View>
  )
}

const s = StyleSheet.create({ page: ui.flex })
