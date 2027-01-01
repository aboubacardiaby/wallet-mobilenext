// The number pad on the Send money page.
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { Delete } from 'lucide-react-native'
import { colors } from '../theme/colors'

const ROWS = [['1', '2', '3'], ['4', '5', '6'], ['7', '8', '9'], ['.', '0', 'back']]
const LABELS = { '.': 'Decimal point', back: 'Delete' }

export default function Keypad({ onKey }) {
  return (
    <View style={s.pad}>
      {ROWS.map(row => (
        <View key={row[0]} style={s.row}>
          {row.map(key => (
            <TouchableOpacity
              key={key}
              style={[s.key, LABELS[key] && s.keyPlain]}
              onPress={() => onKey(key)}
              activeOpacity={0.5}
              accessibilityRole="button"
              accessibilityLabel={LABELS[key] || key}
            >
              {key === 'back' ? <Delete size={24} color={colors.onDark} /> : <Text style={s.text}>{key}</Text>}
            </TouchableOpacity>
          ))}
        </View>
      ))}
    </View>
  )
}

const s = StyleSheet.create({
  pad:      { gap: 8 },
  row:      { flexDirection: 'row', gap: 8 },
  key:      { flex: 1, height: 50, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center' },
  keyPlain: { backgroundColor: 'transparent' },
  text:     { fontSize: 24, fontWeight: '500', color: colors.onDark },
})
