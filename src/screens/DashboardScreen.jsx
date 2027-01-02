import { useState, useRef } from 'react'
import {
  View, Text, TouchableOpacity, StyleSheet,
  Animated, Platform, RefreshControl, Modal, Pressable,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useNavigation } from '@react-navigation/native'
import Toast from 'react-native-toast-message'
import {
  Send, ArrowDownToLine, ArrowLeftRight, Banknote, Plus, LayoutGrid, QrCode, ScanLine,
  Bell, Eye, EyeOff, ArrowUpRight, ArrowDownLeft, HelpCircle, Store, Users,
} from 'lucide-react-native'
import api from '../api/client'
import { useAuth } from '../context/AuthContext'
import TransactionItem from '../components/TransactionItem'
import useLive from '../hooks/useLive'
import Skeleton from '../components/Skeleton'
import EmptyState from '../components/EmptyState'
import PurpleGlow from '../components/PurpleGlow'
import { TopUpArt } from '../components/WelcomeArt'
import { Card, MenuRow, SheetHeader, SIDE } from '../components/ui'
import useHomeCurrency from '../hooks/useHomeCurrency'
import useMoneyRequests from '../hooks/useMoneyRequests'
import useRates from '../hooks/useRates'
import useRecipients from '../hooks/useRecipients'
import useRemembered from '../hooks/useRemembered'
import { openHelp } from '../utils/help'
import { formatRate, rateBetween } from '../utils/rates'
import { updateWave } from '../utils/waveStatus'
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg'
import { colors } from '../theme/colors'

const MAIN_ACTIONS = [
  { label: 'Send',     icon: ArrowUpRight,   screen: 'SendMoney' },
  { label: 'Request',  icon: ArrowDownLeft,  screen: 'RequestMoney' },
  { label: 'Exchange', icon: ArrowLeftRight, screen: 'Exchange' },
]

// Behind the "More" button.
const MORE_ACTIONS = [
  { label: 'Top up',     sub: 'Add money to your wallet', icon: Plus,            screen: 'TopUp' },
  { label: 'Cash In',    sub: 'Give cash to an agent',    icon: ArrowDownToLine, screen: 'CashIn' },
  { label: 'Cash Out',   sub: 'Collect cash',             icon: Banknote,        screen: 'CashOut' },
  { label: 'My QR',      sub: 'Let others scan to pay you', icon: QrCode,        screen: 'QR' },
  { label: 'Recipients', sub: 'People you send to',       icon: Users,           screen: 'Recipients' },
]

function formatTime(d) {
  if (!d) return ''
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}

const PENDING_STATUS = new Set(['pending', 'processing'])

export default function DashboardScreen() {
  const navigation  = useNavigation()
  const insets      = useSafeAreaInsets()
  const { user }    = useAuth()
  const homeCurrency = useHomeCurrency()
  const { rates, fetchedAt, refresh: refreshRates } = useRates()
  const { requests, refresh: refreshRequests } = useMoneyRequests()

  useRecipients() // asked here already, so Send and Request open complete
  const [wallet, setWallet]           = useRemembered('wallet', null)
  const [agent, setAgent]             = useRemembered('agent', null)
  const [txs, setTxs]                 = useState([])
  const [loadingWallet, setLoadingWallet] = useState(true)
  const [loadingTxs, setLoadingTxs]   = useState(true)
  const [hideBalance, setHideBalance] = useState(false)
  const [moreOpen, setMoreOpen]       = useState(false)
  const [refreshing, setRefreshing]   = useState(false)

  const fetchWallet = async (quiet) => {
    try {
      const { data } = await api.get('wallet/balance')
      setWallet(data)
    } catch { if (!quiet) Toast.show({ type: 'error', text1: 'Could not load balance' }) }
    finally { setLoadingWallet(false) }
  }

  // Agents have a second balance: what they can still add for customers.
  const fetchAgent = () => api.get('cash/agent').then(({ data }) => setAgent(data)).catch(() => {})

  const fetchTxs = async (quiet) => {
    try {
      const { data } = await api.get('wallet/transactions?limit=5')
      setTxs(data.transactions)
      if (quiet) return
      const updated = await updateWave(data.transactions, user?.id)
      if (updated !== data.transactions) {
        setTxs(updated)
        fetchWallet() // a failed transfer was paid back
      }
    } catch { /* silent */ }
    finally { setLoadingTxs(false) }
  }

  const home = wallet?.currency || homeCurrency
  const ticker = ['EUR', 'USD', 'GBP', 'XOF']
    .filter(code => code !== home)
    .slice(0, 3)
    .map(code => ({ code, rate: rateBetween(rates, code, home) }))
    .filter(x => x.rate)

  const onRefresh = async () => {
    setRefreshing(true)
    await Promise.all([fetchWallet(), fetchTxs(), fetchAgent(), refreshRates(), refreshRequests()])
    setRefreshing(false)
  }

  // This tab stays mounted while other screens open on top of it, so it asks again each time it is
  // shown, and while someone looks at it.
  useLive((quiet) => {
    fetchWallet(quiet)
    fetchTxs(quiet)
    fetchAgent()
    if (quiet) refreshRequests()
  }, 8000)

  // The small bar with the balance comes in while the big balance goes under it.
  const scrollY = useRef(new Animated.Value(0)).current
  const [balanceY, setBalanceY] = useState(100)
  const [barOn, setBarOn] = useState(false)
  const barFull = Math.max(25, balanceY + HEADER_TOP - BAR + 44)
  const barFrom = barFull - 24
  const fade = (from, to) => scrollY.interpolate({ inputRange: [barFrom, barFull], outputRange: [from, to], extrapolate: 'clamp' })
  const onScroll = Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], {
    useNativeDriver: Platform.OS !== 'web',
    listener: e => setBarOn(e.nativeEvent.contentOffset.y > barFrom + 12),
  })

  const firstName = user?.full_name?.split(' ')[0] || user?.phone_number || 'there'

  const balance = Number(wallet?.balance ?? 0)
  const balanceDisplay = hideBalance
    ? '••••••'
    : !wallet ? '—'
    : balance.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  // The cents are drawn softer than the whole number.
  const centsAt = /^.*\d\D\d\d$/.test(balanceDisplay) ? balanceDisplay.length - 2 : balanceDisplay.length

  const open = (screen) => { setMoreOpen(false); navigation.navigate(screen) }
  const showHelp = () => {
    setMoreOpen(false)
    openHelp()
  }

  const toPay = requests.filter(r => r.direction === 'in')
  const pendingTxs = txs.filter(t => PENDING_STATUS.has(t.status))
  const recentTxs  = txs.filter(t => !PENDING_STATUS.has(t.status))

  const toggleBalance = () => setHideBalance(h => !h)
  const amount = <>{balanceDisplay.slice(0, centsAt)}<Text style={s.balanceCents}>{balanceDisplay.slice(centsAt)}</Text></>

  return (
    <View style={s.page}>
      <Animated.ScrollView
        onScroll={onScroll}
        scrollEventThrottle={16}
        contentContainerStyle={s.pageContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} colors={[colors.primary]} />
        }
      >

        {/* ── Dark header ── */}
        <View style={[s.header, { paddingTop: insets.top + HEADER_TOP }]}>
          <PurpleGlow />
          <View style={s.column}>
            <View style={s.topRow}>
              <View style={s.hello}>
                <Text style={s.greeting} numberOfLines={1}>Hey {firstName}!</Text>
                <Text style={s.userName} numberOfLines={1}>Welcome back!</Text>
              </View>
              <TopActions navigation={navigation} />
            </View>

            <Text style={s.balanceLabel}>
              {user?.user_type === 'sender' ? 'Diaspora wallet' : 'Available balance'}{wallet?.currency ? ` - ${wallet.currency}` : ''}
            </Text>

            <View style={s.balanceRow} onLayout={e => setBalanceY(e.nativeEvent.layout.y)}>
              {loadingWallet
                ? <Skeleton width={200} height={32} color={colors.glass} shimmerColor={colors.glass} />
                : <>
                    <Text
                      style={[s.balanceAmount, balanceDisplay.length > 12 && s.balanceAmountLong]}
                      numberOfLines={1}
                      adjustsFontSizeToFit
                      minimumFontScale={0.6}
                    >
                      {amount}
                    </Text>
                  </>
              }
            </View>

            {/* Gone when the small bar is there: that one has its own eye. */}
            <Animated.View style={{ opacity: fade(1, 0), pointerEvents: barOn ? 'none' : 'auto' }} aria-hidden={barOn}>
              <TouchableOpacity style={s.hideBtn} onPress={toggleBalance} activeOpacity={0.7} accessibilityRole="button" hitSlop={6}>
                <Text style={s.hideText}>{hideBalance ? 'Show balance' : 'Hide balance'}</Text>
              </TouchableOpacity>
            </Animated.View>

            <View style={s.mainActions}>
              {MAIN_ACTIONS.map(({ label, icon, screen }) => (
                <RoundAction key={label} label={label} icon={icon} onPress={() => navigation.navigate(screen)} />
              ))}
              <RoundAction label="More" icon={LayoutGrid} onPress={() => setMoreOpen(true)} />
            </View>
          </View>
        </View>

        <View style={s.column}>

          {/* ── Top up card: half on the purple, half on the page ── */}
          <View style={s.promo}>
            <SoftWhite />
            <View style={s.promoText}>
              <Text style={s.promoTitle}>Top up your wallet</Text>
              <Text style={s.promoSub}>Add money, then send it home</Text>
              <TouchableOpacity style={s.promoBtn} onPress={() => navigation.navigate('TopUp')} activeOpacity={0.8} accessibilityRole="button">
                <Plus size={18} color={colors.onDark} />
                <Text style={s.promoBtnText}>Top up</Text>
              </TouchableOpacity>
            </View>
            <View><TopUpArt /></View>
          </View>

          {/* ── Only for agents ── */}
          {agent?.is_agent && (
            <Card style={s.requests}>
              <MenuRow
                first
                icon={Store}
                title="Agent balance"
                sub="Cash In and Cash Out for customers"
                right={<Text style={s.agentSum}>{hideBalance ? '••••' : agent.currency ? `${Number(agent.balance).toLocaleString(undefined, { maximumFractionDigits: 2 })} ${agent.currency}` : 'Not set up'}</Text>}
                onPress={() => navigation.navigate('AgentCash')}
              />
            </Card>
          )}

          {/* ── Someone is waiting for money ── */}
          {toPay.length > 0 && (
            <Card style={s.requests}>
              {toPay.slice(0, 3).map((r, i) => (
                <MenuRow
                  key={r.id}
                  first={i === 0}
                  icon={ArrowDownLeft}
                  title={`${r.name || r.phone_number} asks for ${Number(r.amount).toLocaleString(undefined, { maximumFractionDigits: 2 })} ${r.currency}`}
                  sub="Pay or decline"
                  onPress={() => navigation.navigate('Notifications')}
                />
              ))}
            </Card>
          )}

          {/* ── Pending transactions ── */}
          {!loadingTxs && pendingTxs.length > 0 && (
            <View style={s.section}>
              <Text style={[s.sectionTitle, s.sectionTitleAlone]}>In progress</Text>
              <TxList txs={pendingTxs} userId={user?.id} onOpen={tx => navigation.navigate('Transactions', { open: tx.id })} />
            </View>
          )}

          {/* ── Recent transactions ── */}
          {(loadingTxs || txs.length === 0 || recentTxs.length > 0) && (
            <View style={s.section}>
              <View style={s.sectionHeader}>
                <Text style={s.sectionTitle}>Last transactions</Text>
                <SeeAll onPress={() => navigation.navigate('Transactions')} />
              </View>
              {loadingTxs
                ? <View>{[0, 1, 2].map(i => <TxSkeleton key={i} first={i === 0} />)}</View>
                : txs.length === 0
                  ? <View>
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
          {ticker.length > 0 && (
            <View style={s.section}>
              <View style={s.sectionHeader}>
                <Text style={s.sectionTitle}>Exchange rates</Text>
                <Text style={s.sectionNote}>Updated {formatTime(new Date(fetchedAt * 1000))}</Text>
              </View>
              <TouchableOpacity
                style={s.rates}
                onPress={() => navigation.navigate('Exchange')}
                activeOpacity={0.7}
                accessibilityRole="button"
              >
                {ticker.map(({ code, rate }) => (
                  <View key={code} style={s.rate}>
                    <Text style={s.rateCode}>1 {code}</Text>
                    <Text style={s.rateValue}>{formatRate(rate)} <Text style={s.rateUnit}>{home}</Text></Text>
                  </View>
                ))}
              </TouchableOpacity>
            </View>
          )}
        </View>

        <Modal visible={moreOpen} transparent animationType="slide" onRequestClose={() => setMoreOpen(false)}>
          <View style={s.overlay}>
            <Pressable style={StyleSheet.absoluteFill} onPress={() => setMoreOpen(false)} accessibilityRole="button" accessibilityLabel="Close" />
            <View style={[s.sheet, { paddingBottom: insets.bottom + 20 }]}>
              <SheetHeader title="More" onClose={() => setMoreOpen(false)} />
              <View style={s.sheetRows}>
                {MORE_ACTIONS.map(({ label, sub, icon, screen }, i) => (
                  <MenuRow key={label} icon={icon} title={label} sub={sub} first={i === 0} onPress={() => open(screen)} />
                ))}
                <MenuRow icon={HelpCircle} title="Help" onPress={showHelp} />
              </View>
            </View>
          </View>
        </Modal>
      </Animated.ScrollView>

      <Animated.View
        style={[s.bar, { height: insets.top + BAR, paddingTop: insets.top, pointerEvents: barOn ? 'auto' : 'none', opacity: fade(0, 1) }]}
        aria-hidden={!barOn}
      >
        <PurpleGlow />
        <View style={[s.column, s.barRow]}>
          <View style={s.hello}>
            <View style={s.barTop}>
              <Text style={s.barLabel} numberOfLines={1}>Balance{wallet?.currency ? ` - ${wallet.currency}` : ''}</Text>
              <EyeButton hidden={hideBalance} onPress={toggleBalance} />
            </View>
            <Text style={s.barAmount} numberOfLines={1}>{amount}</Text>
          </View>
          <TopActions navigation={navigation} />
        </View>
      </Animated.View>
    </View>
  )
}

// White on the purple, and from there it fades into the page, so the card has no edge below.
// The View gives it the full card: on a phone, 100% of the card itself leaves out its padding.
function SoftWhite() {
  return (
    <View style={[StyleSheet.absoluteFill, s.softWhite]}>
      <Svg width="100%" height="100%">
        <Defs>
          <LinearGradient id="softWhite" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0.4" stopColor={colors.card} />
            <Stop offset="1" stopColor={colors.page} />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#softWhite)" />
      </Svg>
    </View>
  )
}

function EyeButton({ hidden, onPress }) {
  const Icon = hidden ? EyeOff : Eye
  return (
    <TouchableOpacity style={s.eye} onPress={onPress} hitSlop={10} activeOpacity={0.7} accessibilityRole="button" accessibilityLabel={hidden ? 'Show balance' : 'Hide balance'}>
      <Icon size={18} color={colors.onDarkSoft} />
    </TouchableOpacity>
  )
}

function TopActions({ navigation }) {
  return (
    <View style={s.topActions}>
      <TouchableOpacity
        style={s.iconBtn}
        onPress={() => navigation.navigate('QR', { tab: 'pay' })}
        activeOpacity={0.7}
        accessibilityLabel="Scan a QR code"
        accessibilityRole="button"
      >
        <ScanLine size={22} color={colors.onDark} />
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
    </View>
  )
}

function RoundAction({ label, icon: Icon, onPress }) {
  return (
    <TouchableOpacity style={s.mainItem} onPress={onPress} activeOpacity={0.8} accessibilityRole="button">
      <View style={s.mainIcon}><Icon size={24} color={colors.onAction} /></View>
      <Text style={s.mainLabel} numberOfLines={1}>{label}</Text>
    </TouchableOpacity>
  )
}

function SeeAll({ onPress }) {
  return (
    <TouchableOpacity onPress={onPress} activeOpacity={0.7} hitSlop={14} accessibilityRole="button">
      <Text style={s.seeAll}>Show all</Text>
    </TouchableOpacity>
  )
}

function TxList({ txs, userId, onOpen }) {
  return (
    <View>
      {txs.map((tx, i) => (
        <View key={tx.id} style={i > 0 && s.rowLine}>
          <TransactionItem tx={tx} userId={userId} onPress={onOpen && (() => onOpen(tx))} />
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

const HEADER_TOP = 16 // space above the greeting
const BAR = 64 // height of the small balance bar, without the phone's status bar
const PROMO_OVER = 52 // how far the Top up card reaches over the purple

const s = StyleSheet.create({
  agentSum: { fontSize: 15, fontWeight: '700', color: colors.text, fontVariant: ['tabular-nums'] },
  requests:    { marginTop: 12 },
  page:        { flex: 1, backgroundColor: colors.page },
  pageContent: { paddingBottom: 40 },
  // Keeps lines readable when the app is open in a wide browser window.
  column:      { width: '100%', maxWidth: 480, alignSelf: 'center', paddingHorizontal: SIDE },

  // ── Header ───────────────────────────────────────────────────────────────────
  header:     { paddingBottom: 24 + PROMO_OVER, backgroundColor: colors.deep, overflow: 'hidden' },
  topRow:     { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 24 },
  hello:      { flex: 1, minWidth: 0 },
  greeting:   { fontSize: 13, color: colors.onDarkSoft, marginBottom: 2 },
  userName:   { fontSize: 20, fontWeight: '700', color: colors.onDark },
  topActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  iconBtn:    { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.glass, alignItems: 'center', justifyContent: 'center' },

  balanceLabel:      { fontSize: 14, color: colors.onDarkSoft, textAlign: 'center', marginTop: 8, marginBottom: 4 },
  eye:               { width: 28, height: 28, alignItems: 'center', justifyContent: 'center' },
  balanceRow:        { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'center', gap: 8, minHeight: 50 },
  balanceAmount:     { fontSize: 40, lineHeight: 50, fontWeight: '700', color: colors.onDark, letterSpacing: -0.8, flexShrink: 1, fontVariant: ['tabular-nums'] },
  balanceAmountLong: { fontSize: 32 },
  balanceCents:      { color: colors.cents },
  hideBtn:           { alignSelf: 'center', minHeight: 36, marginTop: 8, paddingHorizontal: 18, borderRadius: 18, backgroundColor: colors.glass, justifyContent: 'center' },
  hideText:          { fontSize: 13, fontWeight: '600', color: colors.onDark },

  // The first and last circle stand on the page's left and right lines, with equal gaps between.
  // An item is wider than its circle (76 and 60) so a long label fits; the margin takes that back.
  mainActions:    { flexDirection: 'row', justifyContent: 'space-between', marginTop: 24, marginHorizontal: -8 },
  mainItem:       { width: 76, alignItems: 'center', gap: 8 },
  mainIcon:       { width: 60, height: 60, borderRadius: 30, backgroundColor: colors.action, alignItems: 'center', justifyContent: 'center' },
  mainLabel:      { fontSize: 13, fontWeight: '600', color: colors.onDark },

  bar:       { position: 'absolute', top: 0, left: 0, right: 0, overflow: 'hidden', backgroundColor: colors.deep },
  barRow:    { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
  barTop:    { height: 20, flexDirection: 'row', alignItems: 'center' },
  barLabel:  { flexShrink: 1, fontSize: 13, color: colors.onDarkSoft },
  barAmount: { fontSize: 20, fontWeight: '700', color: colors.onDark, fontVariant: ['tabular-nums'] },

  // ── Body ─────────────────────────────────────────────────────────────────────
  sheetRows:    { paddingHorizontal: SIDE },
  promo:        { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: -PROMO_OVER, padding: 16, borderRadius: 24, overflow: 'hidden', backgroundColor: colors.page },
  softWhite:    { pointerEvents: 'none' },
  promoText:    { flex: 1, minWidth: 0, alignItems: 'flex-start' },
  promoTitle:   { fontSize: 18, fontWeight: '700', color: colors.text },
  promoSub:     { fontSize: 13, color: colors.textSoft, marginTop: 4, marginBottom: 12 },
  promoBtn:     { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, paddingLeft: 14, paddingRight: 20, borderRadius: 22, backgroundColor: colors.primary },
  promoBtnText: { fontSize: 14, fontWeight: '600', color: colors.onDark },

  overlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: colors.overlay },
  sheet:   { width: '100%', maxWidth: 480, alignSelf: 'center', paddingTop: 8, borderTopLeftRadius: 24, borderTopRightRadius: 24, backgroundColor: colors.page },

  section:           { marginTop: 24 },
  sectionHeader:     { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 4 },
  sectionTitle:      { fontSize: 18, fontWeight: '700', color: colors.text },
  sectionTitleAlone: { marginBottom: 4 },
  sectionNote:       { fontSize: 13, color: colors.textSoft },
  seeAll:            { fontSize: 14, fontWeight: '600', color: colors.primary },

  rowLine: { borderTopWidth: 1, borderTopColor: colors.line },

  skeletonRow:  { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14 },
  skeletonText: { flex: 1, gap: 8 },

  rates:     { flexDirection: 'row', justifyContent: 'space-between', gap: 8, paddingVertical: 14 },
  rate:      { gap: 4 },
  rateCode:  { fontSize: 13, color: colors.textSoft },
  rateUnit:  { fontSize: 13, fontWeight: '400' },
  rateValue: { fontSize: 15, fontWeight: '600', color: colors.text, fontVariant: ['tabular-nums'] },
})
