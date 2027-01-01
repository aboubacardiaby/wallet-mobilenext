// A field for the number pad. The pad always types at the end, so the cursor is drawn there,
// after the last digit, and fades softly. The phone's own cursor can land inside a number.
import { useEffect, useRef } from 'react'
import { AccessibilityInfo, Animated, Easing, Platform, StyleSheet, Text, TextInput, View } from 'react-native'
import { padInput } from './PadPage'
import { noOutline } from './ui'
import { colors } from '../theme/colors'

// People who turned animations off on their phone get a cursor that stays still.
let still = false
AccessibilityInfo.isReduceMotionEnabled?.().then(on => { still = !!on }).catch(() => {})

// `style` places the field, `textStyle` is for the digits. `active` shows the cursor.
export default function EndInput({ style, textStyle, active = true, value, placeholder, ...input }) {
  const text = String(value ?? '')
  const size = StyleSheet.flatten(textStyle).fontSize
  return (
    <View style={[s.field, style]}>
      <Text style={[textStyle, s.text, !text && s.empty]} numberOfLines={1}>{text || placeholder}</Text>
      {active && <Cursor key={text} height={Math.round(size * 0.8)} />}
      {/* Lies unseen over the drawn digits, so paste and a real keyboard still work. */}
      <TextInput
        {...padInput}
        style={s.input}
        value={text}
        placeholder={placeholder}
        placeholderTextColor="transparent"
        selectionColor="transparent"
        caretHidden
        {...input}
      />
    </View>
  )
}

// Starts fully visible after every digit, then fades out and in.
function Cursor({ height }) {
  const opacity = useRef(new Animated.Value(1)).current
  useEffect(() => {
    if (still) return
    const fade = toValue => Animated.timing(opacity, {
      toValue, duration: 350, easing: Easing.inOut(Easing.quad), useNativeDriver: Platform.OS !== 'web',
    })
    const loop = Animated.loop(Animated.sequence([Animated.delay(450), fade(0), Animated.delay(150), fade(1)]))
    loop.start()
    return () => loop.stop()
  }, [opacity])
  return <Animated.View style={[s.cursor, { height, opacity }]} />
}

const s = StyleSheet.create({
  field:  { flexDirection: 'row', alignItems: 'center' },
  text:   { flexShrink: 1 },
  empty:  { color: colors.onDarkSoft },
  // Takes no room, so the digits do not move when it comes or goes.
  cursor: { width: 2, marginLeft: 4, marginRight: -6, borderRadius: 1, backgroundColor: colors.onDark },
  input:  { ...StyleSheet.absoluteFillObject, paddingVertical: 0, color: 'transparent', backgroundColor: 'transparent', ...noOutline },
})
