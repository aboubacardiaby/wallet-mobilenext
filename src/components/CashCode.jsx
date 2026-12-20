import { useEffect, useRef, useState } from 'react'
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native'
import Toast from 'react-native-toast-message'
import { CheckCircle, XCircle } from 'lucide-react-native'
import api from '../api/client'
import { confirmAction, paymentError } from '../utils/payments'
import Spinner from './Spinner'

const REASONS = {
  customer:   'You cancelled it.',
  expired:    'The agent did not confirm it in time.',
  wrong_code: 'A wrong code was entered too many times.',
}

const format = (amount, currency) => `${Number(amount).toLocaleString()} ${currency}`

const OUT = {
  color: '#EA580C',
  getStatus: async id => {
    const { data } = await api.get(`/wallet/transaction/${id}`)
    return { status: data.transaction.status, cancel_reason: data.transaction.extra_data?.cancel_reason }
  },
  cancelUrl: id => `/cash/out/${id}/cancel`,
  cancelLabel: 'Cancel cash-out',
  cancelQuestion: 'The money goes back to your wallet.',
  show: item => `Give this code to ${item.agent_name || 'the agent'} at the counter`,
  late: 'After that, the money goes back to your wallet.',
  warning: 'Never send this code by phone or message. Whoever has it can collect your cash.',
  doneTitle: 'Cash-out confirmed',
  doneText: item => `The agent now gives you ${format(item.amount, item.currency)}.`,
  cancelledTitle: 'Cash-out cancelled',
  cancelledText: item => `${format(item.amount, item.currency)} is back in your wallet.`,
}

const IN = {
  color: '#16A34A',
  getStatus: async id => (await api.get(`/cash/in/${id}`)).data,
  cancelUrl: id => `/cash/in/${id}/cancel`,
  cancelLabel: 'Cancel deposit',
  cancelQuestion: 'Cancel only if you have not given the agent any cash, or have it back.',
  show: item => `Give the cash to ${item.agent_name || 'the agent'}, then show this code`,
  late: 'After that, the code no longer works.',
  warning: 'Stay at the counter until this screen says the money is in your wallet.',
  doneTitle: 'Deposit confirmed',
  doneText: item => `${format(item.received_amount, item.currency)} is now in your wallet.`,
  cancelledTitle: 'Deposit cancelled',
  cancelledText: () => 'Nothing was added to your wallet. If you gave the agent cash, ask for it back now.',
}

// The code for the agent, until the agent confirms, the customer cancels or it expires.
export default function CashCode({ item, isCashIn, onDone }) {
  const kind = isCashIn ? IN : OUT
  const [current, setCurrent] = useState(item)
  const [cancelling, setCancelling] = useState(false)
  const status = useRef(item.status)
  const update = next => { status.current = next.status; setCurrent(c => ({ ...c, ...next })) }

  useEffect(() => {
    let stopped = false
    const timer = setInterval(async () => {
      if (status.current !== 'pending') return clearInterval(timer)
      try {
        const next = await kind.getStatus(item.id)
        if (!stopped && status.current === 'pending') update(next)
      } catch { /* no connection: ask again in a moment */ }
    }, 4000)
    return () => { stopped = true; clearInterval(timer) }
  }, [item.id, kind])

  const cancel = () => confirmAction(kind.cancelLabel, kind.cancelQuestion, kind.cancelLabel, async () => {
    setCancelling(true)
    try {
      const { data } = await api.post(kind.cancelUrl(item.id))
      update(data)
    } catch (err) {
      Toast.show({ type: 'error', text1: paymentError(err, 'Could not cancel') })
    } finally { setCancelling(false) }
  })

  if (current.status !== 'pending') {
    const done = current.status === 'completed'
    return (
      <View style={s.box}>
        {done ? <CheckCircle size={48} color="#16A34A" /> : <XCircle size={48} color="#DC2626" />}
        <Text style={s.title}>{done ? kind.doneTitle : kind.cancelledTitle}</Text>
        <Text style={s.text}>
          {done ? kind.doneText(current) : `${REASONS[current.cancel_reason] ?? ''} ${kind.cancelledText(current)}`.trim()}
        </Text>
        <TouchableOpacity style={s.done} onPress={onDone}><Text style={s.doneText}>Done</Text></TouchableOpacity>
      </View>
    )
  }

  const until = new Date(current.expires_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  return (
    <View style={s.box}>
      <Text style={s.title}>{format(current.amount, current.currency)}</Text>
      {isCashIn && Number(current.fee) > 0 && (
        <Text style={s.text}>
          Fee {format(current.fee, current.currency)}. Your wallet gets {format(current.received_amount, current.currency)}.
        </Text>
      )}
      <Text style={s.text}>{kind.show(current)}</Text>
      <Text style={[s.code, { color: kind.color }]} selectable accessibilityLabel={`Code ${String(current.code).split('').join(' ')}`}>{current.code}</Text>
      <Text style={s.text}>Valid until {until}. {kind.late}</Text>
      <Text style={s.warning}>{kind.warning}</Text>
      <TouchableOpacity style={s.cancel} onPress={cancel} disabled={cancelling}>
        {cancelling ? <Spinner size="sm" color="#DC2626" /> : <Text style={s.cancelText}>{kind.cancelLabel}</Text>}
      </TouchableOpacity>
    </View>
  )
}

const s = StyleSheet.create({
  box:        { backgroundColor: '#fff', borderRadius: 20, padding: 24, alignItems: 'center', gap: 12 },
  title:      { fontSize: 22, fontWeight: '700', color: '#111827' },
  text:       { fontSize: 14, color: '#6B7280', textAlign: 'center' },
  code:       { fontSize: 40, fontWeight: '800', letterSpacing: 8, marginVertical: 8 },
  warning:    { fontSize: 13, color: '#B45309', textAlign: 'center' },
  cancel:     { paddingVertical: 14, paddingHorizontal: 24, marginTop: 4 },
  cancelText: { fontSize: 15, fontWeight: '600', color: '#DC2626' },
  done:       { alignSelf: 'stretch', backgroundColor: '#4F46E5', borderRadius: 14, paddingVertical: 15, alignItems: 'center', marginTop: 8 },
  doneText:   { color: '#fff', fontSize: 16, fontWeight: '700' },
})
