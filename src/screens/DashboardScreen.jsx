import { useState, useEffect } from 'react'
import {
  View, Text, TouchableOpacity, StyleSheet,
  ScrollView, RefreshControl, Alert,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useNavigation } from '@react-navigation/native'
import Toast from 'react-native-toast-message'
import {
  Send, ArrowDownToLine, Banknote, Plus,
  Eye, EyeOff, TrendingUp, QrCode,
  Bell, ArrowUpRight, ArrowDownLeft, HelpCircle,
} from 'lucide-react-native'
import api from '../api/client'
import { useAuth } from '../context/AuthContext'
import TransactionItem from '../components/TransactionItem'
import Skeleton from '../components/Skeleton'
import EmptyState from '../components/EmptyState'
import PurpleGlow from '../components/PurpleGlow'
import { colors } from '../theme/colors'

// In the header. The first one is the main action, so only it is filled.
const MAIN_ACTIONS = [
  { label: 'Send',    icon: ArrowUpRight,  screen: 'SendMoney', filled: true },
  { label: 'Request', icon: ArrowDownLeft, screen: 'RequestMoney' },
  { label: 'Top up',  icon: Plus,          screen: 'TopUp' },
  { label: 'QR Code', icon: QrCode,        screen: 'QR' },
]

// On the white card under the header.
const QUICK_ACTIONS = [
  { label: 'Cash In',  icon: ArrowDownToLine, screen: 'CashIn' },
  { label: 'Cash Out', icon: Banknote,        screen: 'CashOut' },
  { label: 'Exchange', icon: TrendingUp,      screen: 'Exchange' },
]

function getGreeting() {
  const h = new Date().getHours()
  if (h < 12) return 'Good morning'
  if (h < 18) return 'Good afternoon'
  return 'Good evening'
}

function formatTime(d) {
  if (!d) return ''
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}

const PENDING_STATUS = new Set(['pending', 'processing'])

export default function DashboardScreen() {
  const navigation  = useNavigation()
  const insets      = useSafeAreaInsets()
  const { user }    = useAuth()

  const [wallet, setWallet]           = useState(null)
  const [txs, setTxs]                 = useState([])
  const [loadingWallet, setLoadingWallet] = useState(true)
  const [loadingTxs, setLoadingTxs]   = useState(true)
  const [hideBalance, setHideBalance] = useState(false)
  const [ticker, setTicker]           = useState(null)
  const [tickerAt, setTickerAt]       = useState(null)
  const [refreshing, setRefreshing]   = useState(false)

  const fetchWallet = async () => {
    try {
      const { data } = await api.get('wallet/balance')
      setWallet(data)
    } catch { Toast.show({ type: 'error', text1: 'Could not load balance' }) }
    finally { setLoadingWallet(false) }
  }

  const fetchTxs = async () => {
    try {
      const { data } = await api.get('wallet/transactions?limit=5')
      setTxs(data.transactions)
    } catch { /* silent */ }
    finally { setLoadingTxs(false) }
  }

  const fetchTicker = async () => {
    try {
      const { data } = await api.get('exchange/rates?base=XOF&popular_only=true')
      const picks = ['EUR', 'USD', 'GBP']
      setTicker(picks.map(code => ({ code, rate: data.rates[code] })).filter(x => x.rate))
      setTickerAt(new Date())
    } catch { /* silent */ }
  }

  const onRefresh = async () => {
    setRefreshing(true)
    await Promise.all([fetchWallet(), fetchTxs(), fetchTicker()])
    setRefreshing(false)
  }

  useEffect(() => { fetchWallet(); fetchTxs(); fetchTicker() }, [])

  // This tab stays mounted while other screens open on top of it, so it must refresh when it
  // regains focus; otherwise a completed top-up leaves the old balance on screen until the
  // customer pulls to refresh.
  useEffect(() => {
    const unsubscribe = navigation.addListener('focus', () => { fetchWallet(); fetchTxs() })
    return unsubscribe
  }, [navigation])

  const initials = user?.full_name
    ? user.full_name.split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase()
    : (user?.email?.[0] || 'U').toUpperCase()

  const firstName = user?.full_name?.split(' ')[0] || user?.phone_number || 'there'

  const balance = Number(wallet?.balance ?? 0)
  const balanceDisplay = hideBalance
    ? '••••••'
    : !wallet ? '—'
    : balance.toLocaleString(undefined, { maximumFractionDigits: 2 })

  const pendingTxs = txs.filter(t => PENDING_STATUS.has(t.status))
  const recentTxs  = txs.filter(t => !PENDING_STATUS.has(t.status))

  return (
    <ScrollView
      style={s.page}
      contentContainerStyle={s.pageContent}
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} colors={[colors.primary]} />
      }
    >

      {/* ── Dark header ── */}
      <View style={[s.header, { paddingTop: insets.top + 16 }]}>
        <PurpleGlow />
        <View style={s.column}>
          <View style={s.topRow}>
            <View style={s.hello}>
              <Text style={s.greeting}>{getGreeting()}</Text>
              <Text style={s.userName} numberOfLines={1}>{firstName}</Text>
            </View>
            <View style={s.topActions}>
              <TouchableOpacity
                style={s.iconBtn}
                onPress={() => Alert.alert('Help & Support', 'Our help center and FAQs are coming soon. For urgent issues, contact your support team.')}
                activeOpacity={0.7}
                accessibilityLabel="Help and support"
                accessibilityRole="button"
              >
                <HelpCircle size={22} color={colors.onDark} />
              </TouchableOpacity>
              <TouchableOpacity
                style={s.iconBtn}
                onPress={() => navigation.navigate('Notifications')}
                activeOpacity={0.7}
                accessibilityLabel="Notifications"
                accessibilityRole="button"
              >
                <Bell size={22} color={colors.onDark} />
              </TouchableOpacity>
              <TouchableOpacity
                style={s.avatarBtn}
                onPress={() => navigation.navigate('Profile')}
                activeOpacity={0.8}
                accessibilityLabel="Profile"
                accessibilityRole="button"
              >
                <Text style={s.avatarText}>{initials}</Text>
              </TouchableOpacity>
            </View>
          </View>

          <View style={s.balanceLabelRow}>
            <Text style={s.balanceLabel}>
              {user?.user_type === 'sender' ? 'Diaspora wallet' : 'Available balance'}
            </Text>
            <TouchableOpacity
              style={s.eyeBtn}
              onPress={() => setHideBalance(h => !h)}
              activeOpacity={0.7}
              accessibilityLabel={hideBalance ? 'Show balance' : 'Hide balance'}
              accessibilityRole="button"
            >
              {hideBalance
                ? <EyeOff size={18} color={colors.onDarkSoft} />
                : <Eye    size={18} color={colors.onDarkSoft} />
              }
            </TouchableOpacity>
          </View>

          <View style={s.balanceRow}>
            {loadingWallet
              ? <Skeleton width={200} height={32} color="rgba(255,255,255,0.12)" shimmerColor="rgba(255,255,255,0.12)" />
              : <>
                  <Text
                    style={[s.balanceAmount, balanceDisplay.length > 12 && s.balanceAmountLong]}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.6}
                  >
                    {balanceDisplay}
                  </Text>
                  <Text style={s.balanceCcy}>{wallet?.currency ?? ''}</Text>
                </>
            }
          </View>

          <View style={s.mainActions}>
            {MAIN_ACTIONS.map(({ label, icon: Icon, screen, filled }) => (
              <TouchableOpacity
                key={label}
                style={s.mainItem}
                onPress={() => navigation.navigate(screen)}
                activeOpacity={0.8}
                accessibilityRole="button"
              >
                <View style={[s.mainIcon, filled && s.mainIconFilled]}>
                  <Icon size={24} color={filled ? colors.primary : colors.onDark} />
                </View>
                <Text style={s.mainLabel} numberOfLines={1}>{label}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      </View>

      <View style={[s.column, s.body]}>

        {/* ── Quick actions ── */}
        <View style={s.quickRow}>
          {QUICK_ACTIONS.map(({ label, icon: Icon, screen }) => (
            <TouchableOpacity
              key={label}
              style={s.quickItem}
              onPress={() => navigation.navigate(screen)}
              activeOpacity={0.7}
              accessibilityRole="button"
            >
              <View style={s.quickIcon}>
                <Icon size={20} color={colors.primary} />
              </View>
              <Text style={s.quickLabel} numberOfLines={1}>{label}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* ── Pending transactions ── */}
        {!loadingTxs && pendingTxs.length > 0 && (
          <View style={s.section}>
            <Text style={[s.sectionTitle, s.sectionTitleAlone]}>In progress</Text>
            <TxList txs={pendingTxs} userId={user?.id} />
          </View>
        )}

        {/* ── Recent transactions ── */}
        {(loadingTxs || txs.length === 0 || recentTxs.length > 0) && (
          <View style={s.section}>
            <View style={s.sectionHeader}>
              <Text style={s.sectionTitle}>Recent</Text>
              <SeeAll onPress={() => navigation.navigate('Transactions')} />
            </View>
            {loadingTxs
              ? <View style={s.card}>{[0, 1, 2].map(i => <TxSkeleton key={i} first={i === 0} />)}</View>
              : txs.length === 0
                ? <View style={s.card}>
                    <EmptyState
                      icon={Send}
                      title="No transactions yet"
                      sub="Your transfer history will appear here"
                      cta="Send your first transfer"
                      onCta={() => navigation.navigate('SendMoney')}
                    />
                  </View>
                : <TxList txs={recentTxs} userId={user?.id} />
            }
          </View>
        )}

        {/* ── Exchange rates ── */}
        {ticker && ticker.length > 0 && (
          <View style={s.section}>
            <View style={s.sectionHeader}>
              <Text style={s.sectionTitle}>Exchange rates</Text>
              <Text style={s.sectionNote}>Updated {formatTime(tickerAt)}</Text>
            </View>
            <TouchableOpacity
              style={[s.card, s.rates]}
              onPress={() => navigation.navigate('Exchange')}
              activeOpacity={0.7}
              accessibilityRole="button"
            >
              {ticker.map(({ code, rate }) => (
                <View key={code} style={s.rate}>
                  <Text style={s.rateCode}>1 XOF in {code}</Text>
                  <Text style={s.rateValue}>
                    {rate < 0.01 ? rate.toFixed(6) : rate.toFixed(4)}
                  </Text>
                </View>
              ))}
            </TouchableOpacity>
          </View>
        )}
      </View>

    </ScrollView>
  )
}

function SeeAll({ onPress }) {
  return (
    <TouchableOpacity onPress={onPress} activeOpacity={0.7} hitSlop={14} accessibilityRole="button">
      <Text style={s.seeAll}>See all</Text>
    </TouchableOpacity>
  )
}

function TxList({ txs, userId }) {
  return (
    <View style={s.card}>
      {txs.map((tx, i) => (
        <View key={tx.id} style={i > 0 && s.rowLine}>
          <TransactionItem tx={tx} userId={userId} />
        </View>
      ))}
    </View>
  )
}

function TxSkeleton({ first }) {
  return (
    <View style={[s.skeletonRow, !first && s.rowLine]}>
      <Skeleton width={40} height={40} borderRadius={20} color={colors.line} />
      <View style={s.skeletonText}>
        <Skeleton width={90} height={12} color={colors.line} />
        <Skeleton width={130} height={10} color={colors.line} />
      </View>
      <Skeleton width={70} height={12} color={colors.line} />
    </View>
  )
}

const s = StyleSheet.create({
  page:        { flex: 1, backgroundColor: colors.page },
  pageContent: { paddingBottom: 32 },
  // Keeps lines readable when the app is open in a wide browser window.
  column:      { width: '100%', maxWidth: 600, alignSelf: 'center', paddingHorizontal: 20 },

  // ── Header ───────────────────────────────────────────────────────────────────
  header:     { backgroundColor: colors.deep, paddingBottom: 64, overflow: 'hidden' },
  topRow:     { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 24 },
  hello:      { flex: 1, minWidth: 0 },
  greeting:   { fontSize: 13, color: colors.onDarkSoft, marginBottom: 2 },
  userName:   { fontSize: 20, fontWeight: '700', color: colors.onDark },
  topActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  iconBtn:    { width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.14)', alignItems: 'center', justifyContent: 'center' },
  avatarBtn:  { width: 44, height: 44, borderRadius: 22, backgroundColor: '#6A5AE8', alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontSize: 14, fontWeight: '700', color: colors.onDark },

  balanceLabelRow:   { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingLeft: 44 },
  balanceLabel:      { fontSize: 14, color: colors.onDarkSoft },
  eyeBtn:            { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  balanceRow:        { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'center', gap: 8, minHeight: 50 },
  balanceAmount:     { fontSize: 40, lineHeight: 50, fontWeight: '700', color: colors.onDark, letterSpacing: -0.8, flexShrink: 1, fontVariant: ['tabular-nums'] },
  balanceAmountLong: { fontSize: 32 },
  balanceCcy:        { fontSize: 16, fontWeight: '600', color: colors.onDarkSoft },

  mainActions:    { flexDirection: 'row', marginTop: 24 },
  mainItem:       { flex: 1, alignItems: 'center', gap: 8 },
  mainIcon:       { width: 56, height: 56, borderRadius: 28, backgroundColor: 'rgba(255,255,255,0.16)', alignItems: 'center', justifyContent: 'center' },
  mainIconFilled: { backgroundColor: colors.card },
  mainLabel:      { fontSize: 13, fontWeight: '600', color: colors.onDark },

  // ── Body ─────────────────────────────────────────────────────────────────────
  body:       { marginTop: -40 },
  quickRow:   { flexDirection: 'row', paddingVertical: 16, borderRadius: 20, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card },
  quickItem:  { flex: 1, alignItems: 'center', gap: 8 },
  quickIcon:  { width: 44, height: 44, borderRadius: 14, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  quickLabel: { fontSize: 13, fontWeight: '500', color: colors.text },

  section:           { marginTop: 28 },
  sectionHeader:     { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 10 },
  sectionTitle:      { fontSize: 17, fontWeight: '700', color: colors.text },
  sectionTitleAlone: { marginBottom: 10 },
  sectionNote:       { fontSize: 12, color: colors.textSoft },
  seeAll:            { fontSize: 14, fontWeight: '600', color: colors.primary },

  card:    { backgroundColor: colors.card, borderRadius: 16, borderWidth: 1, borderColor: colors.line, paddingHorizontal: 16 },
  rowLine: { borderTopWidth: 1, borderTopColor: colors.line },

  skeletonRow:  { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14 },
  skeletonText: { flex: 1, gap: 8 },

  rates:     { flexDirection: 'row', justifyContent: 'space-between', gap: 8, paddingVertical: 14 },
  rate:      { gap: 4 },
  rateCode:  { fontSize: 12, color: colors.textSoft },
  rateValue: { fontSize: 15, fontWeight: '600', color: colors.text, fontVariant: ['tabular-nums'] },
})
