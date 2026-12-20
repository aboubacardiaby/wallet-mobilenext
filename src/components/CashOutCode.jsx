import { useEffect, useRef, useState } from 'react'
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native'
import Toast from 'react-native-toast-message'
import { CheckCircle, XCircle } from 'lucide-react-native'
import api from '../api/client'
import { confirmAction, paymentError } from '../utils/payments'
import Spinner from './Spinner'

const CANCELLED = {
  customer:   'You cancelled it.',
  expired:    'The agent did not confirm it in time.',
  wrong_code: 'A wrong code was entered too many times.',
}

// The code for the agent, until the agent confirms, the customer cancels or it expires.
export default function CashOutCode({ cashOut, onDone }) {
  const [current, setCurrent] = useState(cashOut)
  const [cancelling, setCancelling] = useState(false)
  const status = useRef(cashOut.status)
  const update = next => { status.current = next.status; setCurrent(c => ({ ...c, ...next })) }

  useEffect(() => {
    let stopped = false
    const timer = setInterval(async () => {
      if (status.current !== 'pending') return clearInterval(timer)
      try {
        const { data } = await api.get(`/wallet/transaction/${cashOut.id}`)
        if (stopped || status.current !== 'pending') return
        update({ status: data.transaction.status, cancel_reason: data.transaction.extra_data?.cancel_reason })
      } catch { /* no connection: ask again in a moment */ }
    }, 4000)
    return () => { stopped = true; clearInterval(timer) }
  }, [cashOut.id])

  const cancel = () => confirmAction('Cancel cash-out', 'The money goes back to your wallet.', 'Cancel cash-out', async () => {
    setCancelling(true)
    try {
      const { data } = await api.post(`/cash/out/${cashOut.id}/cancel`)
      update(data)
    } catch (err) {
      Toast.show({ type: 'error', text1: paymentError(err, 'Could not cancel') })
    } finally { setCancelling(false) }
  })

  const amount = `${Number(current.amount).toLocaleString()} ${current.currency}`

  if (current.status !== 'pending') {
    const paid = current.status === 'completed'
    return (
      <View style={s.box}>
        {paid ? <CheckCircle size={48} color="#16A34A" /> : <XCircle size={48} color="#DC2626" />}
        <Text style={s.title}>{paid ? 'Cash-out confirmed' : 'Cash-out cancelled'}</Text>
        <Text style={s.text}>
          {paid ? `The agent now gives you ${amount}.`
            : `${CANCELLED[current.cancel_reason] ?? ''} ${amount} is back in your wallet.`.trim()}
        </Text>
        <TouchableOpacity style={s.done} onPress={onDone}><Text style={s.doneText}>Done</Text></TouchableOpacity>
      </View>
    )
  }

  const until = new Date(current.expires_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  return (
    <View style={s.box}>
      <Text style={s.title}>{amount}</Text>
      <Text style={s.text}>Give this code to {current.agent_name || 'the agent'} at the counter</Text>
      <Text style={s.code} selectable accessibilityLabel={`Code ${String(current.code).split('').join(' ')}`}>{current.code}</Text>
      <Text style={s.text}>Valid until {until}. After that, the money goes back to your wallet.</Text>
      <Text style={s.warning}>Never send this code by phone or message. Whoever has it can collect your cash.</Text>
      <TouchableOpacity style={s.cancel} onPress={cancel} disabled={cancelling}>
        {cancelling ? <Spinner size="sm" color="#DC2626" /> : <Text style={s.cancelText}>Cancel cash-out</Text>}
      </TouchableOpacity>
    </View>
  )
}

const s = StyleSheet.create({
  box:        { backgroundColor: '#fff', borderRadius: 20, padding: 24, alignItems: 'center', gap: 12 },
  title:      { fontSize: 22, fontWeight: '700', color: '#111827' },
  text:       { fontSize: 14, color: '#6B7280', textAlign: 'center' },
  code:       { fontSize: 40, fontWeight: '800', letterSpacing: 8, color: '#EA580C', marginVertical: 8 },
  warning:    { fontSize: 13, color: '#B45309', textAlign: 'center' },
  cancel:     { paddingVertical: 14, paddingHorizontal: 24, marginTop: 4 },
  cancelText: { fontSize: 15, fontWeight: '600', color: '#DC2626' },
  done:       { alignSelf: 'stretch', backgroundColor: '#4F46E5', borderRadius: 14, paddingVertical: 15, alignItems: 'center', marginTop: 8 },
  doneText:   { color: '#fff', fontSize: 16, fontWeight: '700' },
})
