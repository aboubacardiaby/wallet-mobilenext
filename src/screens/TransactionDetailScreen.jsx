import { useCallback, useState } from 'react'
import { View, Text, TouchableOpacity, StyleSheet, ScrollView } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useFocusEffect, useNavigation, useRoute } from '@react-navigation/native'
import { ArrowLeft } from 'lucide-react-native'
import api from '../api/client'
import { useAuth } from '../context/AuthContext'
import { describe, statusOf } from '../components/TransactionItem'

const money = (amount, currency) => `${Number(amount).toLocaleString(undefined, { maximumFractionDigits: 2 })} ${currency}`

export default function TransactionDetailScreen() {
  const navigation = useNavigation()
  const insets = useSafeAreaInsets()
  const { user } = useAuth()
  const listed = useRoute().params.tx
  const [tx, setTx] = useState(listed)

  // The list may be older than the payment: an agent can confirm it at any moment.
  useFocusEffect(useCallback(() => {
    api.get(`/wallet/transaction/${listed.id}`).then(({ data }) => setTx({
      ...data.transaction,
      // Only the list looks up the recipient's name.
      extra_data: { ...data.transaction.extra_data, recipient_name: listed.extra_data?.recipient_name },
    })).catch(() => {})
  }, [listed]))

  const { label, isDebit, sign, amount, currency } = describe(tx, user?.id)
  const status = statusOf(tx.status)
  const extra = tx.extra_data ?? {}
  const waiting = tx.status === 'pending'

  const rows = [
    ['Date', new Date(tx.created_at).toLocaleString()],
    [isDebit ? 'To' : 'From', isDebit
      ? [extra.recipient_name, tx.to_phone].filter((v, i, all) => v && all.indexOf(v) === i).join(' · ')
      : tx.from_phone],
    ['Fee', isDebit && Number(tx.fee) > 0 && money(tx.fee, tx.currency)],
    ['Recipient gets', isDebit && extra.received_amount != null && money(extra.received_amount, extra.recv_currency || tx.currency)],
    ['Rate', extra.recv_currency && extra.recv_currency !== tx.currency && extra.exchange_rate
      && `1 ${tx.currency} = ${Number(extra.exchange_rate).toFixed(4)} ${extra.recv_currency}`],
    ['Pickup place', tx.type === 'cash_pickup' && [extra.agent_name, extra.agent_address, extra.agent_phone].filter(Boolean).join('\n')],
    ['Reason', tx.description],
    ['Reference', tx.transaction_ref],
  ].filter(([, value]) => value)

  return (
    <ScrollView style={s.container} contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}>
      <View style={[s.header, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={s.backBtn} accessibilityLabel="Back">
          <ArrowLeft size={20} color="#374151" />
        </TouchableOpacity>
        <Text style={s.title}>{label}</Text>
        <View style={{ width: 36 }} />
      </View>

      <View style={s.content}>
        <View style={[s.card, { alignItems: 'center' }]}>
          <Text style={[s.amount, { color: isDebit ? '#DC2626' : '#16A34A' }]}>{sign}{money(amount, currency)}</Text>
          <Text style={[s.status, { color: status.color, backgroundColor: status.bg }]}>{status.label}</Text>
        </View>

        {waiting && isDebit && tx.type === 'cash_pickup' && extra.pickup_code && (
          <View style={[s.card, { alignItems: 'center' }]}>
            <Text style={s.label}>Pickup code, for the recipient only</Text>
            <Text style={s.code} selectable>{extra.pickup_code}</Text>
          </View>
        )}
        {waiting && isDebit && tx.type === 'cash_out' && (
          <TouchableOpacity style={s.btn} onPress={() => navigation.navigate('CashOut')}>
            <Text style={s.btnText}>Show the code for the agent</Text>
          </TouchableOpacity>
        )}

        <View style={s.card}>
          {rows.map(([name, value]) => (
            <View key={name} style={s.row}>
              <Text style={s.label}>{name}</Text>
              <Text style={s.value} selectable>{value}</Text>
            </View>
          ))}
        </View>
      </View>
    </ScrollView>
  )
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F9FAFB' },
  header:    { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingBottom: 12 },
  backBtn:   { width: 36, height: 36, borderRadius: 12, backgroundColor: '#F3F4F6', alignItems: 'center', justifyContent: 'center' },
  title:     { fontSize: 18, fontWeight: '700', color: '#111827' },
  content:   { paddingHorizontal: 20, gap: 12 },
  card:      { backgroundColor: '#fff', borderRadius: 20, padding: 20, gap: 14 },
  amount:    { fontSize: 28, fontWeight: '800' },
  status:    { fontSize: 13, fontWeight: '600', paddingHorizontal: 12, paddingVertical: 4, borderRadius: 999, overflow: 'hidden' },
  code:      { fontSize: 36, fontWeight: '800', letterSpacing: 8, color: '#D97706' },
  row:       { flexDirection: 'row', justifyContent: 'space-between', gap: 16 },
  label:     { fontSize: 13, color: '#6B7280' },
  value:     { flex: 1, fontSize: 14, fontWeight: '500', color: '#111827', textAlign: 'right' },
  btn:       { backgroundColor: '#EA580C', borderRadius: 14, paddingVertical: 15, alignItems: 'center' },
  btnText:   { color: '#fff', fontSize: 16, fontWeight: '700' },
})
