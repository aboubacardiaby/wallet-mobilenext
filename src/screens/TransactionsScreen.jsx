import { useState, useEffect, useMemo } from 'react'
import { ActivityIndicator, Modal, RefreshControl, ScrollView, SectionList, StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useNavigation } from '@react-navigation/native'
import Toast from 'react-native-toast-message'
import { ArrowLeftRight, Search } from 'lucide-react-native'
import EmptyState from '../components/EmptyState'
import ErrorState from '../components/ErrorState'
import api from '../api/client'
import { useAuth } from '../context/AuthContext'
import TransactionItem from '../components/TransactionItem'
import { transactionView } from '../utils/transactionView'
import { updateWave } from '../utils/waveStatus'
import { Button, Card, Chip, Field, Header, Row, SheetHeader, ui } from '../components/ui'
import { colors } from '../theme/colors'

const TYPE_LABEL = { send: 'Sent', receive: 'Received', cash_in: 'Cash In', cash_out: 'Cash Out' }

const FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'sent', label: 'Sent' },
  { id: 'received', label: 'Received' },
  { id: 'pending', label: 'Pending' },
  { id: 'failed', label: 'Failed' },
]

const STATUS_COLOR = { completed: colors.good, failed: colors.bad, rejected: colors.bad, cancelled: colors.textSoft }

export default function TransactionsScreen() {
  const insets = useSafeAreaInsets()
  const navigation = useNavigation()
  const { user } = useAuth()
  const [txs, setTxs] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [page, setPage] = useState(1)
  const [hasMore, setHasMore] = useState(true)
  const [selectedTx, setSelectedTx] = useState(null)
  const [filter, setFilter] = useState('all')
  const [query, setQuery] = useState('')
  const [refreshing, setRefreshing] = useState(false)
  const [hasError, setHasError] = useState(false)

  const load = async (p = 1, replace = true, isRefresh = false) => {
    setHasError(false)
    if (p === 1) setPage(1)
    if (isRefresh) setRefreshing(true)
    else if (p === 1) setLoading(true)
    else setLoadingMore(true)
    try {
      const { data } = await api.get(`/wallet/transactions?page=${p}&limit=20`)
      setTxs(prev => replace ? data.transactions : [...prev, ...data.transactions])
      setHasMore(data.transactions.length === 20)
      updateWave(data.transactions, user?.id).then(updated => {
        if (updated === data.transactions) return
        const byId = new Map(updated.map(tx => [tx.id, tx]))
        setTxs(prev => prev.map(tx => byId.get(tx.id) || tx))
      })
    } catch (err) {
      if (p === 1) setHasError(true)
      Toast.show({ type: 'error', text1: 'Failed to load transactions' })
    } finally {
      if (isRefresh) setRefreshing(false)
      else { setLoading(false); setLoadingMore(false) }
    }
  }

  const onRefresh = () => load(1, true, true)

  useEffect(() => { load(1) }, [])

  const loadMore = () => {
    if (!hasMore || loadingMore) return
    const next = page + 1
    setPage(next)
    load(next, false)
  }

  const filteredTxs = useMemo(() => {
    return txs.map(tx => transactionView(tx, user?.id)).filter(tx => {
      const q = query.trim().toLowerCase()
      const matchesQuery = !q
        || (tx.recipient_name || '').toLowerCase().includes(q)
        || (tx.to_phone || '').toLowerCase().includes(q)
        || (tx.from_phone || '').toLowerCase().includes(q)
        || String(tx.amount).includes(q)
      if (!matchesQuery) return false

      if (filter === 'all') return true
      if (filter === 'sent') return tx.isDebit
      if (filter === 'received') return !tx.isDebit
      if (filter === 'pending') return ['pending', 'processing'].includes(tx.status)
      if (filter === 'failed') return ['failed', 'rejected'].includes(tx.status)
      return true
    })
  }, [txs, filter, query, user?.id])

  const txSections = useMemo(() => {
    const groups = {}
    filteredTxs.forEach(tx => {
      const d = new Date(tx.created_at)
      const header = d.toLocaleDateString('en', { weekday: 'short', month: 'short', day: 'numeric' })
      if (!groups[header]) groups[header] = []
      groups[header].push(tx)
    })
    return Object.entries(groups).map(([title, data]) => ({ title, data }))
  }, [filteredTxs])

  const goToSend = (tx, autoConfirm = false) => {
    setSelectedTx(null)
    const amount = String(tx.send_amount ?? tx.amount ?? '')
    navigation.navigate('SendMoney', {
      to_phone: tx.to_phone,
      amount,
      ...(autoConfirm && { autoConfirm: Date.now() }),
    })
  }

  // ── Detail sheet ─────────────────────────────────────────────────────────────
  const tx = selectedTx
  const isSend = tx?.isDebit
  const date = tx
    ? new Date(tx.created_at).toLocaleDateString('en', {
        month: 'short', day: 'numeric', year: 'numeric',
        hour: '2-digit', minute: '2-digit',
      })
    : ''
  const ccy = tx?.send_currency ?? tx?.currency
  const money = n => Number(n).toLocaleString(undefined, { maximumFractionDigits: 2 })

  const renderItem = ({ item, index, section }) => (
    <View style={[s.item, index === 0 && s.itemFirst, index === section.data.length - 1 && s.itemLast]}>
      <TransactionItem tx={item} userId={user?.id} onPress={() => setSelectedTx(item)} />
    </View>
  )

  return (
    <View style={ui.page}>
      <Header title="History" back={false} />

      <View style={[ui.column, s.tools]}>
        <Field
          placeholder="Search name, phone or amount"
          value={query}
          onChangeText={setQuery}
          autoCorrect={false}
          left={<Search size={18} color={colors.textSoft} />}
          style={s.search}
        />
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={s.chipsScroll}
          contentContainerStyle={s.chips}
          keyboardShouldPersistTaps="handled"
        >
          {FILTERS.map(f => (
            <Chip key={f.id} label={f.label} active={filter === f.id} onPress={() => setFilter(f.id)} />
          ))}
        </ScrollView>
      </View>

      {loading ? (
        <View style={ui.center}><ActivityIndicator size="large" color={colors.primary} /></View>
      ) : hasError ? (
        <ErrorState title="Couldn’t load transactions" sub="Check your internet, then try again." onRetry={() => load(1)} />
      ) : filteredTxs.length === 0 ? (
        <EmptyState
          icon={ArrowLeftRight}
          title={txs.length === 0 ? 'No transactions yet' : 'No transactions found'}
          sub={txs.length === 0 ? 'Your transfer history will appear here' : 'Try a different filter or search term'}
          cta={txs.length === 0 ? 'Send your first transfer' : null}
          onCta={txs.length === 0 ? () => navigation.navigate('SendMoney') : null}
        />
      ) : (
        <SectionList
          sections={txSections}
          keyExtractor={tx => String(tx.id)}
          renderItem={renderItem}
          renderSectionHeader={({ section: { title } }) => (
            <View style={s.dayRow}><Text style={s.day}>{title}</Text></View>
          )}
          contentContainerStyle={[ui.column, s.list]}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
          onEndReached={loadMore}
          onEndReachedThreshold={0.3}
          ListFooterComponent={loadingMore
            ? <View style={s.more}><ActivityIndicator color={colors.primary} /></View>
            : null}
        />
      )}

      {/* ── Transaction details ── */}
      <Modal
        visible={!!selectedTx}
        animationType="slide"
        transparent
        onRequestClose={() => setSelectedTx(null)}
      >
        <View style={ui.overlay}>
          <TouchableOpacity style={ui.flex} activeOpacity={1} onPress={() => setSelectedTx(null)} accessibilityLabel="Close details" />
          {tx && (
            <View style={[ui.sheet, { paddingBottom: insets.bottom + 16 }]}>
              <SheetHeader title={TYPE_LABEL[tx.kind]} onClose={() => setSelectedTx(null)} />
              <ScrollView style={ui.sheetScroll} showsVerticalScrollIndicator={false}>
                <Text style={[s.amount, !isSend && { color: colors.good }]}>
                  {isSend ? '-' : '+'}{money(tx.shownAmount)} <Text style={s.amountCcy}>{tx.shownCurrency}</Text>
                </Text>
                <Text style={[ui.hint, s.date]}>{date}</Text>

                <Card>
                  <Row
                    first
                    label="Status"
                    value={tx.status?.replace(/_/g, ' ')}
                    color={STATUS_COLOR[tx.status] ?? colors.warn}
                    valueStyle={s.status}
                  />
                  {isSend
                    ? <Row label="Recipient" value={tx.recipient_name || tx.to_phone} sub={tx.recipient_name ? tx.to_phone : null} />
                    : <Row label="Sender" value={tx.from_phone} />}
                  {isSend && tx.received_amount != null && tx.recv_currency && tx.recv_currency !== ccy && (
                    <Row label={tx.status === 'completed' ? 'They got' : 'They get'} value={`${money(tx.received_amount)} ${tx.recv_currency}`} />
                  )}
                  <Row label="Fee" value={isSend && tx.fee != null ? `${Number(tx.fee).toFixed(2)} ${ccy}` : null} />
                  <Row label="Rate" value={tx.exchange_rate != null && tx.recv_currency !== ccy ? `1 ${ccy} = ${tx.exchange_rate} ${tx.recv_currency}` : null} />
                  <Row label="Description" value={tx.description} />
                  <Row label="Reference" value={tx.transaction_ref ? tx.transaction_ref.slice(0, 20) + '…' : null} />
                </Card>
              </ScrollView>

              {tx.kind === 'send' && (
                <View style={s.actions}>
                  <Button title="Send same amount" onPress={() => goToSend(tx, true)} />
                  <Button title="Edit and send" kind="secondary" onPress={() => goToSend(tx, false)} />
                </View>
              )}
            </View>
          )}
        </View>
      </Modal>
    </View>
  )
}

const s = StyleSheet.create({
  tools:       { paddingTop: 16 },
  search:      { marginBottom: 12 },
  chipsScroll: { flexGrow: 0, marginHorizontal: -20 },
  chips:       { gap: 8, paddingHorizontal: 20 },
  list:        { paddingBottom: 24 },
  dayRow:      { backgroundColor: colors.page, paddingTop: 20, paddingBottom: 8 },
  day:         { fontSize: 14, fontWeight: '600', color: colors.textSoft },
  item:        { backgroundColor: colors.card, paddingHorizontal: 16, borderWidth: 1, borderTopWidth: 0, borderColor: colors.line },
  itemFirst:   { borderTopWidth: 1, borderTopLeftRadius: 16, borderTopRightRadius: 16 },
  itemLast:    { borderBottomLeftRadius: 16, borderBottomRightRadius: 16 },
  more:        { paddingVertical: 16, alignItems: 'center' },
  amount:      { fontSize: 32, fontWeight: '700', color: colors.text, textAlign: 'center', marginTop: 8, fontVariant: ['tabular-nums'] },
  amountCcy:   { fontSize: 18, fontWeight: '600' },
  date:        { textAlign: 'center', marginTop: 4, marginBottom: 20 },
  status:      { textTransform: 'capitalize', fontWeight: '700' },
  actions:     { gap: 10, paddingHorizontal: 20, paddingTop: 16 },
})
