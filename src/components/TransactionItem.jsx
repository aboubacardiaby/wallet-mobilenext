import { View, Text, TouchableOpacity, StyleSheet } from 'react-native'
import { ArrowUpRight, ArrowDownLeft, Banknote, ArrowDownToLine, ChevronRight, Landmark, Store } from 'lucide-react-native'
import { transactionView } from '../utils/transactionView'
import { colors } from '../theme/colors'

const TYPE_CONFIG = {
  send:     { icon: ArrowUpRight,    label: 'Sent' },
  receive:  { icon: ArrowDownLeft,   label: 'Received' },
  cash_in:  { icon: ArrowDownToLine, label: 'Cash In' },
  cash_out: { icon: Banknote,        label: 'Cash Out' },
  bank_transfer: { icon: Landmark,   label: 'Bank transfer' },
  agent_balance: { icon: Store,      label: 'From agent balance' },
}

// Finished transactions show their date instead, so only the ones that need attention stand out.
const STATUS_COLOR = { failed: colors.bad, rejected: colors.bad, cancelled: colors.textSoft }

export default function TransactionItem({ tx, userId, onPress }) {
  const { isDebit, kind, shownAmount, shownCurrency } = transactionView(tx, userId)
  const cfg = TYPE_CONFIG[kind]
  const Icon = cfg.icon
  const sign = isDebit ? '-' : '+'
  const counterparty = isDebit ? tx.extra_data?.recipient_name || tx.to_phone : tx.from_phone
  const date = new Date(tx.created_at).toLocaleDateString('en', {
    month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit',
  })
  const done = tx.status === 'completed'

  return (
    <TouchableOpacity style={s.row} onPress={onPress} disabled={!onPress} activeOpacity={0.7} accessibilityRole={onPress ? 'button' : undefined}>
      <View style={s.iconBox}>
        <Icon size={18} color={colors.primary} />
      </View>
      <View style={s.info}>
        <Text style={s.label} numberOfLines={1}>{cfg.label}</Text>
        <Text style={s.sub} numberOfLines={1}>{counterparty || date}</Text>
      </View>
      <View style={s.right}>
        <Text style={[s.amount, !isDebit && s.amountIn]}>
          {sign}{Number(shownAmount).toLocaleString(undefined, { maximumFractionDigits: 2 })}{' '}
          <Text style={s.currency}>{shownCurrency}</Text>
        </Text>
        {done
          ? counterparty ? <Text style={s.sub}>{date}</Text> : null
          : <Text style={[s.status, { color: STATUS_COLOR[tx.status] ?? colors.warn }]}>{tx.status?.replace(/_/g, ' ')}</Text>
        }
      </View>
      {onPress && <ChevronRight size={14} color={colors.textSoft} />}
    </TouchableOpacity>
  )
}

const s = StyleSheet.create({
  row:      { flexDirection: 'row', alignItems: 'center', paddingVertical: 14, gap: 12 },
  iconBox:  { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  info:     { flex: 1, minWidth: 0 },
  label:    { fontSize: 15, fontWeight: '600', color: colors.text },
  sub:      { fontSize: 13, color: colors.textSoft, marginTop: 3 },
  right:    { alignItems: 'flex-end' },
  amount:   { fontSize: 15, fontWeight: '600', color: colors.text, fontVariant: ['tabular-nums'] },
  amountIn: { color: colors.good },
  currency: { fontSize: 13, fontWeight: '400' },
  status:   { fontSize: 13, fontWeight: '600', marginTop: 3, textTransform: 'capitalize' },
})
