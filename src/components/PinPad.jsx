// A page to enter a 4-digit PIN. It calls onDone(pin) after the fourth digit.
// Give it a new `key` to start again with an empty PIN.
import { useEffect, useState } from 'react'
import { StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native'
import { Eye, EyeOff } from 'lucide-react-native'
import PadPage, { pad, padInput } from './PadPage'
import { ui } from './ui'
import { colors } from '../theme/colors'

const LENGTH = 4

export default function PinPad({ title, sub, error, busy, onDone, onBack, children }) {
  const [pin, setPin] = useState('')
  const [show, setShow] = useState(false)

  useEffect(() => {
    if (pin.length === LENGTH) onDone(pin)
    // Only a new PIN may send it, not a redraw of the page around it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pin])

  return (
    <PadPage
      title={title}
      sub={sub}
      error={error}
      busy={busy}
      onBack={onBack}
      onKey={key => setPin(p => key === 'back' ? p.slice(0, -1) : (p + key).slice(0, LENGTH))}
      below={children}
    >
      <View style={s.row}>
        <View style={ui.headerGap} />
        <View style={s.digits}>
          {Array.from({ length: LENGTH }, (_, i) => (
            <View key={i} style={s.slot}>
              {show && pin[i]
                ? <Text style={s.digit}>{pin[i]}</Text>
                : <View style={[s.dot, pin[i] && s.dotFull]} />}
            </View>
          ))}
          <TextInput
            {...padInput}
            style={pad.hidden}
            value={pin}
            onChangeText={v => setPin(v.replace(/\D/g, '').slice(0, LENGTH))}
            editable={!busy}
            autoComplete="off"
            caretHidden
            autoFocus
            accessibilityLabel={`${title}, ${pin.length} of ${LENGTH} digits entered`}
          />
        </View>
        <TouchableOpacity style={s.eye} onPress={() => setShow(v => !v)} activeOpacity={0.7} accessibilityRole="button" accessibilityLabel={show ? 'Hide PIN' : 'Show PIN'}>
          {show ? <EyeOff size={20} color={colors.onDark} /> : <Eye size={20} color={colors.onDark} />}
        </TouchableOpacity>
      </View>
    </PadPage>
  )
}

const s = StyleSheet.create({
  row:     { height: 58, flexDirection: 'row', alignItems: 'center' },
  digits:  { flexDirection: 'row' },
  slot:    { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  dot:     { width: 18, height: 18, borderRadius: 9, borderWidth: 2, borderColor: colors.onDark },
  dotFull: { backgroundColor: colors.onDark },
  digit:   { width: 48, fontSize: 32, lineHeight: 40, fontWeight: '700', textAlign: 'center', color: colors.onDark, fontVariant: ['tabular-nums'] },
  eye:     { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
})
