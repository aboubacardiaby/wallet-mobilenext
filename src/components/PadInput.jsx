// A field for the number pad, with its own cursor that fades softly. It stands after the last
// digit; a tap between two digits, or a finger that slides over them, moves it there.
import { Fragment, useEffect, useRef } from 'react'
import { AccessibilityInfo, Animated, Easing, Platform, StyleSheet, Text, TextInput, View } from 'react-native'
import { padInput } from './PadPage'
import { noOutline } from './ui'
import { countAfter, cursorIndex, keyBetween } from '../utils/cursor'
import { colors } from '../theme/colors'

const SLIDE = 8 // from here a touch is a slide and not a tap

// People who turned animations off on their phone get a cursor that stays still.
let still = false
AccessibilityInfo.isReduceMotionEnabled?.().then(on => { still = !!on }).catch(() => {})

// `after` is how many characters stand behind the cursor, `onMove` gets the new number.
// `onKey` gets single keys of a real keyboard, `onChangeText` a pasted text.
// `style` places the field, `textStyle` is for the digits. `active` shows the cursor and hides the
// placeholder, except a 0: that is the amount itself.
export default function PadInput({ style, textStyle, active = true, value, placeholder, after, onMove, onKey, onChangeText, ...input }) {
  const text = String(value ?? '')
  const size = StyleSheet.flatten(textStyle).fontSize
  const index = cursorIndex(text, after)
  const start = useRef(0) // where the drawn digits begin
  const places = useRef([]) // and where each of them is
  const touch = useRef(null)

  // A new, shorter value: the cursor cannot stand further back than its start.
  const most = countAfter(text, 0)
  useEffect(() => { if (active && after > most) onMove(most) }, [active, after, most, onMove])

  const moveTo = (fieldX) => {
    const x = fieldX - start.current
    let i = 0
    while (i < text.length && places.current[i] && x > places.current[i].x + places.current[i].width / 2) i++
    onMove(countAfter(text, i))
  }
  const events = Platform.OS === 'web' ? {
    onClick: e => moveTo(e.nativeEvent.offsetX),
  } : {
    onTouchStart: ({ nativeEvent: e }) => { touch.current = { x: e.pageX, y: e.pageY, left: e.pageX - e.locationX } },
    onTouchMove: ({ nativeEvent: e }) => {
      const t = touch.current
      if (!t) return
      if (!t.slides && Math.abs(e.pageY - t.y) > SLIDE) touch.current = null // the page scrolls
      else if (t.slides || Math.abs(e.pageX - t.x) > SLIDE) { t.slides = true; moveTo(e.pageX - t.left) }
    },
    onTouchEnd: () => {
      if (touch.current && !touch.current.slides) moveTo(touch.current.x - touch.current.left)
      touch.current = null
    },
    onTouchCancel: () => { touch.current = null },
  }

  const change = (next) => {
    const key = keyBetween(text, next)
    if (!key) return onChangeText(next)
    if (key === 'back' || /[\d.]/.test(key)) onKey(key)
  }

  const cursor = <Cursor key={`${text} ${index}`} height={Math.round(size * 0.8)} atEnd={index === text.length} />

  return (
    <View style={[s.field, style]} {...events}>
      <View style={s.drawn} aria-hidden onLayout={e => { start.current = e.nativeEvent.layout.x }}>
        {text || (active && placeholder !== '0') ? null : <Text style={[textStyle, s.empty]} numberOfLines={1}>{placeholder}</Text>}
        {[...text].map((char, i) => (
          <Fragment key={i}>
            {active && i === index ? cursor : null}
            <Text style={[textStyle, s.char]} onLayout={e => { places.current[i] = e.nativeEvent.layout }}>{char === ' ' ? '\u00A0' : char}</Text>
          </Fragment>
        ))}
        {active && index === text.length ? cursor : null}
      </View>
      {/* Lies unseen over the drawn digits, so paste and a real keyboard still work. */}
      <TextInput
        {...padInput}
        style={s.input}
        value={text}
        onChangeText={change}
        placeholder={placeholder}
        placeholderTextColor="transparent"
        selectionColor="transparent"
        caretHidden
        {...input}
      />
    </View>
  )
}

// Starts fully visible after every digit and every move, then fades out and in.
function Cursor({ height, atEnd }) {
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
  return <Animated.View style={[s.cursor, atEnd && s.cursorEnd, { height, opacity }]} />
}

const s = StyleSheet.create({
  field:     { flexDirection: 'row', alignItems: 'center' },
  drawn:     { flexDirection: 'row', alignItems: 'center' },
  char:      { flexShrink: 0 },
  empty:     { color: colors.onDarkSoft },
  // Takes no room, so the digits do not move when it comes or goes.
  cursor:    { width: 2, marginHorizontal: -1, borderRadius: 1, backgroundColor: colors.onDark },
  cursorEnd: { marginLeft: 4, marginRight: -6 },
  input:     { ...StyleSheet.absoluteFillObject, paddingVertical: 0, color: 'transparent', backgroundColor: 'transparent', ...noOutline },
})
