import { View, Text, TouchableOpacity, StyleSheet } from 'react-native'
import { useNavigation } from '@react-navigation/native'
import { ArrowUpRight, ArrowDownLeft, Banknote, ArrowDownToLine } from 'lucide-react-native'

const TYPE_CONFIG = {
  send:     { icon: ArrowUpRight,    color: '#EF4444', bg: '#FEF2F2', sign: '-', label: 'Sent' },
  receive:  { icon: ArrowDownLeft,   color: '#22C55E', bg: '#F0FDF4', sign: '+', label: 'Received' },
  cash_in:  { icon: ArrowDownToLine, color: '#3B82F6', bg: '#EFF6FF', sign: '+', label: 'Cash In' },
  cash_out: { icon: Banknote,        color: '#F97316', bg: '#FFF7ED', sign: '-', label: 'Cash Out' },
  cash_pickup: { icon: Banknote,     color: '#D97706', bg: '#FFFBEB', sign: '-', label: 'Cash Pickup' },
  wave_pickup: { icon: ArrowUpRight, color: '#2563EB', bg: '#EFF6FF', sign: '-', label: 'Wave' },
  top_up:   { icon: ArrowDownToLine, color: '#3B82F6', bg: '#EFF6FF', sign: '+', label: 'Top-up' },
  ach_debit:  { icon: ArrowDownToLine, color: '#3B82F6', bg: '#EFF6FF', sign: '+', label: 'From Bank' },
  ach_credit: { icon: ArrowUpRight,  color: '#EF4444', bg: '#FEF2F2', sign: '-', label: 'To Bank' },
}

const STATUS = {
  completed: { label: 'Completed', color: '#16A34A', bg: '#F0FDF4' },
  picked_up: { label: 'Picked up', color: '#16A34A', bg: '#F0FDF4' },
  pending:   { label: 'Pending',   color: '#CA8A04', bg: '#FEFCE8' },
  failed:    { label: 'Failed',    color: '#DC2626', bg: '#FEF2F2' },
  cancelled: { label: 'Cancelled', color: '#DC2626', bg: '#FEF2F2' },
}

export const statusOf = status => STATUS[status] ?? { ...STATUS.pending, label: String(status ?? '').replace(/_/g, ' ') }

// How one transaction looks to the person who is signed in.
export function describe(tx, userId) {
  const isDebit = tx.from_user_id === userId
  // 'send' and 'remittance' are the same row for both people: sent for one, received for the other.
  const cfg = (tx.type !== 'send' && TYPE_CONFIG[tx.type]) || (isDebit ? TYPE_CONFIG.send : TYPE_CONFIG.receive)
  // The receiver sees what arrived, in their own currency.
  const extra = tx.extra_data ?? {}
  const received = !isDebit && extra.received_amount != null
  return {
    ...cfg, isDebit, sign: isDebit ? '-' : '+',
    amount: received ? extra.received_amount : tx.amount,
    currency: (received && extra.recv_currency) || tx.currency,
  }
}

export default function TransactionItem({ tx, userId }) {
  const navigation = useNavigation()
  const { icon: Icon, color, bg, label, isDebit, sign, amount, currency } = describe(tx, userId)
  const status = statusOf(tx.status)
  const amountColor = isDebit ? '#DC2626' : '#16A34A'
  const counterparty = isDebit ? tx.to_phone : tx.from_phone
  const date = new Date(tx.created_at).toLocaleDateString('en', {
    month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit',
  })

  return (
    <TouchableOpacity style={s.row} activeOpacity={0.7} onPress={() => navigation.navigate('TransactionDetail', { tx })}>
      <View style={[s.iconBox, { backgroundColor: bg }]}>
        <Icon size={18} color={color} />
      </View>
      <View style={s.info}>
        <Text style={s.label}>{label}</Text>
        <Text style={s.sub} numberOfLines={1}>{counterparty || date}</Text>
      </View>
      <View style={s.right}>
        <Text style={[s.amount, { color: amountColor }]}>
          {sign}{Number(amount).toLocaleString()}{' '}
          <Text style={s.currency}>{currency}</Text>
        </Text>
        <View style={[s.badge, { backgroundColor: status.bg }]}>
          <Text style={[s.badgeText, { color: status.color }]}>{status.label}</Text>
        </View>
      </View>
    </TouchableOpacity>
  )
}

const s = StyleSheet.create({
  row:          { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, gap: 12 },
  iconBox:      { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  info:         { flex: 1, minWidth: 0 },
  label:        { fontSize: 14, fontWeight: '600', color: '#1F2937' },
  sub:          { fontSize: 12, color: '#9CA3AF', marginTop: 1 },
  right:        { alignItems: 'flex-end' },
  amount:       { fontSize: 14, fontWeight: '700' },
  currency:     { fontSize: 11, fontWeight: '400' },
  badge:        { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 999, marginTop: 3 },
  badgeText:    { fontSize: 10 },
})
