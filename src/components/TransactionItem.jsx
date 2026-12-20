import { View, Text, StyleSheet } from 'react-native'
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

export default function TransactionItem({ tx, userId }) {
  const isDebit = tx.from_user_id === userId
  // 'send' and 'remittance' are the same row for both people: sent for one, received for the other.
  const cfg = (tx.type !== 'send' && TYPE_CONFIG[tx.type]) || (isDebit ? TYPE_CONFIG.send : TYPE_CONFIG.receive)
  // The receiver sees what arrived, in their own currency.
  const extra = tx.extra_data ?? {}
  const received = !isDebit && extra.received_amount != null
  const amount = received ? extra.received_amount : tx.amount
  const currency = (received && extra.recv_currency) || tx.currency
  const Icon = cfg.icon
  const sign = isDebit ? '-' : '+'
  const amountColor = isDebit ? '#DC2626' : '#16A34A'
  const counterparty = isDebit ? tx.to_phone : tx.from_phone
  const date = new Date(tx.created_at).toLocaleDateString('en', {
    month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit',
  })

  return (
    <View style={s.row}>
      <View style={[s.iconBox, { backgroundColor: cfg.bg }]}>
        <Icon size={18} color={cfg.color} />
      </View>
      <View style={s.info}>
        <Text style={s.label}>{cfg.label}</Text>
        <Text style={s.sub} numberOfLines={1}>{counterparty || date}</Text>
      </View>
      <View style={s.right}>
        <Text style={[s.amount, { color: amountColor }]}>
          {sign}{Number(amount).toLocaleString()}{' '}
          <Text style={s.currency}>{currency}</Text>
        </Text>
        <View style={[s.badge, tx.status === 'completed' ? s.badgeGreen : s.badgeYellow]}>
          <Text style={[s.badgeText, tx.status === 'completed' ? s.badgeTextGreen : s.badgeTextYellow]}>
            {tx.status}
          </Text>
        </View>
      </View>
    </View>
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
  badgeGreen:   { backgroundColor: '#F0FDF4' },
  badgeYellow:  { backgroundColor: '#FEFCE8' },
  badgeText:    { fontSize: 10, textTransform: 'capitalize' },
  badgeTextGreen:  { color: '#16A34A' },
  badgeTextYellow: { color: '#CA8A04' },
})
