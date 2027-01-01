// The number pad for amounts and PINs. A PIN has no decimal point.
import { memo, useRef } from 'react'
import { Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { Delete } from 'lucide-react-native'
import { colors } from '../theme/colors'

const ROWS = [['1', '2', '3'], ['4', '5', '6'], ['7', '8', '9'], ['.', '0', 'back']]
const LABELS = { '.': 'Decimal point', back: 'Delete' }

// It is drawn once, not again for every digit: give it an `onKey` that stays the same.
export default memo(function Keypad({ onKey, decimal = true, disabled }) {
  return (
    <View style={s.pad}>
      {ROWS.map(row => (
        <View key={row[0]} style={s.row}>
          {row.map(name => name === '.' && !decimal
            ? <View key={name} style={s.cell} />
            : <Key key={name} name={name} onKey={onKey} disabled={disabled} />)}
        </View>
      ))}
    </View>
  )
})

// A key counts when the finger comes down, not when it goes up. On a phone it listens to the touch itself,
// so the next key also works while the finger before it is still on the glass.
function Key({ name, onKey, disabled }) {
  const counted = useRef(false)
  const down = () => {
    if (disabled) return
    counted.current = true
    onKey(name)
  }
  // Only a screen reader presses without a finger coming down first.
  const press = () => {
    if (!counted.current) onKey(name)
    counted.current = false
  }
  return (
    <View style={s.cell} onTouchStart={Platform.OS === 'web' ? undefined : down}>
      <TouchableOpacity
        style={[s.key, LABELS[name] && s.keyPlain]}
        onPressIn={Platform.OS === 'web' ? down : undefined}
        onPress={press}
        disabled={disabled}
        activeOpacity={0.5}
        accessibilityRole="button"
        accessibilityLabel={LABELS[name] || name}
      >
        {name === 'back' ? <Delete size={24} color={colors.onDark} /> : <Text style={s.text}>{name}</Text>}
      </TouchableOpacity>
    </View>
  )
}

const s = StyleSheet.create({
  pad:      { margin: -4 },
  row:      { flexDirection: 'row' },
  // The space between the keys belongs to them, so a touch there is not lost.
  cell:     { flex: 1, padding: 4 },
  key:      { height: 46, borderRadius: 10, backgroundColor: colors.glass, alignItems: 'center', justifyContent: 'center' },
  keyPlain: { backgroundColor: 'transparent' },
  text:     { fontSize: 24, fontWeight: '600', color: colors.onDark },
})
