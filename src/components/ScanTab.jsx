// The round scan button in the middle of the bottom bar.
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { ScanLine } from 'lucide-react-native'
import { colors } from '../theme/colors'

export default function ScanTab({ onPress }) {
  return (
    <TouchableOpacity style={s.tab} onPress={onPress} activeOpacity={0.8} accessibilityRole="button" accessibilityLabel="Scan or show a QR code">
      <View style={s.circle}><ScanLine size={28} color={colors.onDark} /></View>
      <Text style={s.label}>QR</Text>
    </TouchableOpacity>
  )
}

const s = StyleSheet.create({
  tab:    { flex: 1, alignItems: 'center', justifyContent: 'flex-end' },
  circle: { width: 52, height: 52, marginTop: -26, marginBottom: 4, borderRadius: 26, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  label:  { fontSize: 12, fontWeight: '600', color: colors.primary, marginTop: 1, marginBottom: 2 },
})
