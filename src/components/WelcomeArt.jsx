// Pictures for the Welcome screen. Our own drawings, built from plain shapes and the
// app's icons. They show only things the app can do.
import { StyleSheet, Text, View } from 'react-native'
import Svg, { Circle, Path, Rect } from 'react-native-svg'
import { ArrowDownLeft, ArrowUpRight, Banknote, Check, Eye, ShieldCheck } from 'lucide-react-native'
import { colors } from '../theme/colors'

const GambiaFlag = () => (
  <View style={s.flag}>
    {[['#CE1126', 7], ['#FFFFFF', 1.5], ['#0C1C8C', 5], ['#FFFFFF', 1.5], ['#3A7728', 7]].map(([backgroundColor, flex], i) => (
      <View key={i} style={{ flex, backgroundColor }} />
    ))}
  </View>
)

function WalletCard({ style, flag, name, balance, phone }) {
  return (
    <View style={[s.card, style]}>
      <View style={s.chip}>{flag}<Text style={s.chipText}>{name}</Text></View>
      <View>
        <Text style={s.small}>Your balance</Text>
        <View style={s.balance}>
          <Text style={s.amount}>{balance}</Text>
          <View style={s.eye}><Eye size={14} color={colors.onDark} /></View>
        </View>
      </View>
      <View>
        <Text style={s.small}>Phone number</Text>
        <Text style={s.phone}>{phone}</Text>
      </View>
    </View>
  )
}

// Two example wallets, one abroad and one at home, with a hand-drawn line.
export function SendArt() {
  return (
    <View style={s.stage}>
      <Svg width={110} height={80} style={s.squiggle}>
        <Path d="M4 74 C10 40 34 22 58 30 C78 37 66 58 54 48 C40 36 62 4 82 10 C96 14 98 26 106 20" stroke={colors.onDarkSoft} strokeWidth={1.5} fill="none" strokeLinecap="round" />
      </Svg>
      <WalletCard
        style={s.cardBack} name="Euro" balance="€250.00" phone="•••• 4521"
        flag={<View style={[s.flag, s.coin]}><Text style={s.coinText}>€</Text></View>}
      />
      <WalletCard style={s.cardFront} name="Dalasi" balance="D18,400.00" phone="•••• 7310" flag={<GambiaFlag />} />
      <View style={s.pill}>
        <View style={s.pillIcon}><ArrowDownLeft size={14} color={colors.primary} /></View>
        <Text style={s.pillText}>Request</Text>
      </View>
    </View>
  )
}

// For the Top up card on Home: a wallet with coins dropping in.
export function TopUpArt() {
  return (
    <Svg width={104} height={96} viewBox="0 0 104 96">
      <Circle cx="38" cy="16" r="11" fill="#F5B83D" /><Circle cx="38" cy="16" r="7" fill="#FFD56B" />
      <Circle cx="66" cy="26" r="9" fill="#F5B83D" /><Circle cx="66" cy="26" r="5.5" fill="#FFD56B" />
      <Rect x="10" y="34" width="80" height="54" rx="14" fill={colors.deepEnd} />
      <Rect x="10" y="42" width="84" height="48" rx="14" fill={colors.violet} />
      <Rect x="66" y="56" width="34" height="20" rx="10" fill={colors.card} />
      <Circle cx="77" cy="66" r="4.5" fill={colors.primary} />
    </Svg>
  )
}

// A shield over the four PIN dots.
export function SecureArt() {
  return (
    <View style={s.stage}>
      <View style={s.ring}><View style={s.ringInner}><ShieldCheck size={64} color={colors.onDark} strokeWidth={1.5} /></View></View>
      <View style={s.pin}>{[0, 1, 2, 3].map(i => <View key={i} style={s.pinDot} />)}</View>
    </View>
  )
}

// Three transactions, the last one just finished.
export function TrackArt() {
  const rows = [[ArrowDownLeft, 96], [Banknote, 70], [ArrowUpRight, 112]]
  return (
    <View style={s.stage}>
      <View style={s.list}>
        {rows.map(([Icon, width], i) => (
          <View key={width} style={[s.item, i === 2 && s.itemActive]}>
            <View style={[s.itemIcon, i === 2 && s.itemIconActive]}><Icon size={18} color={colors.onDark} /></View>
            <View style={s.itemLines}>
              <View style={[s.bar, { width }, i === 2 && s.barDark]} />
              <View style={[s.bar, s.barSoft, { width: width * 0.6 }, i === 2 && s.barGrey]} />
            </View>
            {i === 2 && <View style={s.done}><Check size={14} color={colors.onDark} strokeWidth={3} /></View>}
          </View>
        ))}
      </View>
    </View>
  )
}

const GLASS = 'rgba(255,255,255,0.14)'

const s = StyleSheet.create({
  stage:     { width: 300, height: 284, alignItems: 'center', justifyContent: 'center' },
  bar:       { height: 8, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.85)' },
  barSoft:   { backgroundColor: 'rgba(255,255,255,0.4)' },
  barDark:   { backgroundColor: colors.deep },
  barGrey:   { backgroundColor: '#C3C8D6' },

  squiggle:  { position: 'absolute', top: 18, left: 4 },
  card:      { position: 'absolute', width: 196, height: 152, borderRadius: 16, padding: 14, justifyContent: 'space-between' },
  cardBack:  { top: 0, right: -34, backgroundColor: 'rgba(190,160,255,0.28)' },
  cardFront: { top: 108, left: 26, backgroundColor: colors.violet },
  chip:      { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 4, paddingLeft: 4, paddingRight: 10, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.18)' },
  chipText:  { fontSize: 11, fontWeight: '600', color: colors.onDark },
  flag:      { width: 20, height: 20, borderRadius: 10, overflow: 'hidden' },
  coin:      { backgroundColor: '#1F4FA8', alignItems: 'center', justifyContent: 'center' },
  coinText:  { fontSize: 12, fontWeight: '700', color: colors.onDark },
  small:     { fontSize: 10, color: colors.onDark },
  balance:   { flexDirection: 'row', alignItems: 'center', gap: 8 },
  amount:    { fontSize: 21, fontWeight: '600', color: colors.onDark },
  eye:       { width: 24, height: 24, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.22)', alignItems: 'center', justifyContent: 'center' },
  phone:     { fontSize: 11, fontWeight: '700', color: colors.onDark },
  pill:      { position: 'absolute', right: 2, top: 240, flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 8, paddingLeft: 10, paddingRight: 16, borderRadius: 20, backgroundColor: '#8F74D8', transform: [{ rotate: '18deg' }] },
  pillIcon:  { width: 22, height: 22, borderRadius: 7, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  pillText:  { fontSize: 13, fontWeight: '600', color: colors.onDark },

  ring:      { width: 168, height: 168, borderRadius: 84, backgroundColor: 'rgba(255,255,255,0.08)', alignItems: 'center', justifyContent: 'center' },
  ringInner: { width: 120, height: 120, borderRadius: 60, backgroundColor: colors.violet, alignItems: 'center', justifyContent: 'center' },
  pin:       { flexDirection: 'row', gap: 14, marginTop: -14, paddingVertical: 14, paddingHorizontal: 24, borderRadius: 24, backgroundColor: colors.card },
  pinDot:    { width: 12, height: 12, borderRadius: 6, backgroundColor: colors.primary },

  list:           { width: 270, gap: 10 },
  item:           { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 18, backgroundColor: GLASS },
  itemActive:     { backgroundColor: colors.card, marginHorizontal: -12 },
  itemIcon:       { width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.18)', alignItems: 'center', justifyContent: 'center' },
  itemIconActive: { backgroundColor: colors.primary },
  itemLines:      { flex: 1, gap: 8 },
  done:           { width: 24, height: 24, borderRadius: 12, backgroundColor: colors.good, alignItems: 'center', justifyContent: 'center' },
})
