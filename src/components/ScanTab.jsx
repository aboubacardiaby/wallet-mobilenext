// The round scan button in the middle of the bottom bar, and the bar itself: its top line
// runs down and around the button, so the button lies in a round dip.
import { useState } from 'react'
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { ScanLine } from 'lucide-react-native'
import Svg, { Path } from 'react-native-svg'
import { colors } from '../theme/colors'

export const BAR_TOP = 4 // space above the icons in the bar
const SIZE = 54
const MIDDLE = 3 // the middle of the button, this far under the line
const DIP = SIZE / 2 + 7 // radius of the dip: the button and a small gap
const TURN = 22 // radius of the soft turn from the line into the dip

// The line from left to right. Both turns touch the line and the dip without a corner.
function topLine(width) {
  const c = width / 2
  const turnX = Math.sqrt((DIP + TURN) ** 2 - (TURN - MIDDLE) ** 2)
  const part = DIP / (DIP + TURN)
  const x = turnX * part
  const y = MIDDLE + (TURN - MIDDLE) * part
  return `M0 0 H${c - turnX} A${TURN} ${TURN} 0 0 1 ${c - x} ${y} A${DIP} ${DIP} 0 0 0 ${c + x} ${y} A${TURN} ${TURN} 0 0 1 ${c + turnX} 0 H${width}`
}

export function BarBackground() {
  const [{ width, height }, setSize] = useState({ width: 0, height: 0 })
  return (
    <View style={[StyleSheet.absoluteFill, s.bar]} onLayout={e => setSize(e.nativeEvent.layout)}>
      {width > 0 && (
        <Svg width={width} height={height}>
          <Path d={`${topLine(width)} V${height} H0 Z`} fill={colors.card} />
          <Path d={topLine(width)} fill="none" stroke={colors.line} strokeWidth={1.5} />
        </Svg>
      )}
    </View>
  )
}

export default function ScanTab({ onPress }) {
  return (
    <TouchableOpacity style={s.tab} onPress={onPress} hitSlop={{ top: SIZE / 2 }} activeOpacity={0.8} accessibilityRole="button" accessibilityLabel="Scan or show a QR code">
      <View style={s.circle}><ScanLine size={26} color={colors.onDark} /></View>
      <Text style={s.label}>QR</Text>
    </TouchableOpacity>
  )
}

const s = StyleSheet.create({
  bar:    { backgroundColor: colors.page }, // what shows inside the dip
  tab:    { flex: 1, alignItems: 'center', justifyContent: 'flex-end' },
  circle: { position: 'absolute', top: MIDDLE - SIZE / 2 - BAR_TOP, width: SIZE, height: SIZE, borderRadius: SIZE / 2, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  label:  { fontSize: 12, fontWeight: '600', color: colors.primary },
})
