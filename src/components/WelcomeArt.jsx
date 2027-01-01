// Pictures for the Welcome screen. Our own drawings, built from plain shapes and the
// app's icons. They show only things the app can do.
import { StyleSheet, Text, View } from 'react-native'
import { ArrowDownLeft, ArrowUpRight, Banknote, Check, QrCode, ShieldCheck, Wallet } from 'lucide-react-native'
import { colors } from '../theme/colors'

const Bar = ({ width, soft }) => <View style={[s.bar, { width }, soft && s.barSoft]} />

// A wallet card sending to another one.
export function SendArt() {
  return (
    <View style={s.stage}>
      <View style={[s.card, s.cardBack]}>
        <View style={s.between}><Bar width={64} soft /><QrCode size={22} color={colors.onDark} /></View>
      </View>
      <View style={[s.card, s.cardFront]}>
        <View style={s.between}>
          <Text style={s.brand}>Kalipeh</Text>
          <Wallet size={22} color={colors.onDark} />
        </View>
        <View style={s.lines}><Bar width={120} /><Bar width={72} soft /></View>
      </View>
      <View style={s.pill}>
        <View style={s.pillIcon}><ArrowUpRight size={16} color={colors.onDark} /></View>
        <Text style={s.pillText}>Send</Text>
      </View>
    </View>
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
  stage:     { width: 300, height: 250, alignItems: 'center', justifyContent: 'center' },
  bar:       { height: 8, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.85)' },
  barSoft:   { backgroundColor: 'rgba(255,255,255,0.4)' },
  barDark:   { backgroundColor: colors.deep },
  barGrey:   { backgroundColor: '#C3C8D6' },
  between:   { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  lines:     { gap: 10 },

  card:      { position: 'absolute', width: 226, height: 138, borderRadius: 20, padding: 18, justifyContent: 'space-between' },
  cardBack:  { top: 14, right: 6, backgroundColor: GLASS, transform: [{ rotate: '9deg' }] },
  cardFront: { bottom: 34, left: 8, backgroundColor: '#6A5AE8', transform: [{ rotate: '-5deg' }] },
  brand:     { fontSize: 18, fontWeight: '700', color: colors.onDark },
  pill:      { position: 'absolute', right: 14, bottom: 12, flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 8, paddingLeft: 8, paddingRight: 16, borderRadius: 24, backgroundColor: colors.card },
  pillIcon:  { width: 28, height: 28, borderRadius: 14, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  pillText:  { fontSize: 15, fontWeight: '700', color: colors.primary },

  ring:      { width: 168, height: 168, borderRadius: 84, backgroundColor: 'rgba(255,255,255,0.08)', alignItems: 'center', justifyContent: 'center' },
  ringInner: { width: 120, height: 120, borderRadius: 60, backgroundColor: '#6A5AE8', alignItems: 'center', justifyContent: 'center' },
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
