// The purple page used from the phone number to the PIN, so all those steps look the same:
// title and input in the middle, and `below` with the number pad always in view at the bottom.
import { useCallback, useEffect, useRef, useState } from 'react'
import { Keyboard, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Enter from './Enter'
import Keypad from './Keypad'
import PurpleGlow from './PurpleGlow'
import Spinner from './Spinner'
import { TopBar, noOutline, SIDE } from './ui'
import { colors } from '../theme/colors'

// For inputs filled by the number pad: the phone's own keyboard stays closed.
export const padInput = {
  showSoftInputOnFocus: false,
  inputMode: Platform.OS === 'web' ? 'none' : undefined,
}

// `bar` puts the title in the top line instead, as on the pages inside the app.
export default function PadPage({ bar, right, title, sub, error, busy, onBack, onKey, decimal = false, children, below }) {
  const insets = useSafeAreaInsets()
  // While someone types text with the phone's own keyboard, the number pad makes room for it.
  const [typing, setTyping] = useState(false)
  useEffect(() => {
    const subs = [
      Keyboard.addListener('keyboardDidShow', () => setTyping(true)),
      Keyboard.addListener('keyboardDidHide', () => setTyping(false)),
    ]
    return () => subs.forEach(s => s?.remove())
  }, [])
  // Always the newest onKey behind a function that stays the same, so the pad is not drawn again for each digit.
  const latest = useRef(onKey)
  latest.current = onKey
  const press = useCallback(key => latest.current(key), [])
  return (
    <KeyboardAvoidingView style={pad.page} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <PurpleGlow />
      <View style={[pad.column, { paddingTop: insets.top + 12 }]}>
        <TopBar title={bar} onBack={onBack} right={right} />
      </View>
      <ScrollView
        style={pad.scroll}
        contentContainerStyle={[pad.column, pad.content]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <Enter style={[pad.middle, bar && pad.middleBar]}>
          {title ? <Text style={pad.title} accessibilityRole="header">{title}</Text> : null}
          {sub ? <Text style={pad.sub}>{sub}</Text> : null}
          <View style={[pad.input, bar && pad.inputBar]}>{children}</View>
          <View style={[pad.status, bar && !busy && !error && pad.statusNone]}>
            {busy
              ? <Spinner size="sm" color={colors.onDark} />
              : error ? <Text style={pad.error} accessibilityLiveRegion="polite">{error}</Text> : null}
          </View>
        </Enter>
      </ScrollView>
      <View style={[pad.column, pad.bottom, { paddingBottom: insets.bottom + 16 }]}>
        {below ? <View style={pad.below}>{below}</View> : null}
        {onKey && !typing && <Keypad onKey={press} decimal={decimal} disabled={busy} />}
      </View>
    </KeyboardAvoidingView>
  )
}

// A field for words on the purple pages. The placeholder goes away as soon as it is tapped.
export function PadText({ style, placeholder, onFocus, onBlur, ...input }) {
  const [focused, setFocused] = useState(false)
  return (
    <TextInput
      style={[pad.text, style]}
      placeholder={focused ? '' : placeholder}
      placeholderTextColor={colors.onDarkSoft}
      selectionColor={colors.onDark}
      accessibilityLabel={placeholder}
      onFocus={e => { setFocused(true); onFocus?.(e) }}
      onBlur={e => { setFocused(false); onBlur?.(e) }}
      {...input}
    />
  )
}

export function PadButton({ title, onPress, disabled }) {
  return (
    <TouchableOpacity style={[pad.btn, disabled && pad.btnOff]} onPress={onPress} disabled={disabled} activeOpacity={0.85} accessibilityRole="button" accessibilityState={{ disabled: !!disabled }}>
      <Text style={[pad.btnText, disabled && pad.btnTextOff]}>{title}</Text>
    </TouchableOpacity>
  )
}

export function PadLink({ title, onPress, disabled }) {
  return (
    <TouchableOpacity style={pad.link} onPress={onPress} disabled={disabled} activeOpacity={0.7} accessibilityRole="button" accessibilityState={{ disabled: !!disabled }}>
      <Text style={pad.linkText}>{title}</Text>
    </TouchableOpacity>
  )
}

export const pad = StyleSheet.create({
  page:    { flex: 1, backgroundColor: colors.deep, overflow: 'hidden' },
  column:  { width: '100%', maxWidth: 480, alignSelf: 'center', paddingHorizontal: SIDE },
  scroll:  { flex: 1 },
  content: { flexGrow: 1 },
  // Starts at the top, so the title does not jump between steps.
  middle:  { flexGrow: 1, alignItems: 'center', paddingTop: 28, paddingBottom: 8 },
  middleBar:  { paddingTop: 0 },
  statusNone: { minHeight: 0, marginTop: 0 },
  title:   { fontSize: 26, fontWeight: '700', color: colors.onDark, textAlign: 'center' },
  sub:     { maxWidth: 320, marginTop: 6, fontSize: 15, lineHeight: 22, color: colors.onDarkSoft, textAlign: 'center' },
  input:   { width: '100%', alignItems: 'center', marginTop: 28 },
  inputBar: { marginTop: 4 },
  status:  { minHeight: 44, marginTop: 8, justifyContent: 'center' },
  error:   { maxWidth: 320, fontSize: 14, lineHeight: 20, fontWeight: '600', color: colors.badOnDark, textAlign: 'center' },
  bottom:  { gap: 12, paddingTop: 8 },
  below:   { gap: 8 },

  box:     { width: '100%', height: 58, flexDirection: 'row', alignItems: 'center', borderRadius: 18, borderWidth: 1, borderColor: colors.glassLine, backgroundColor: colors.glass },
  text:    { flex: 1, minWidth: 0, alignSelf: 'stretch', paddingHorizontal: 16, paddingVertical: 0, fontSize: 20, fontWeight: '600', color: colors.onDark, fontVariant: ['tabular-nums'], ...noOutline },
  // Lies over drawn digits, so a real keyboard, paste and SMS fill-in still work.
  hidden:  { ...StyleSheet.absoluteFillObject, opacity: 0, ...noOutline },

  btn:        { height: 52, borderRadius: 26, backgroundColor: colors.padCta, alignItems: 'center', justifyContent: 'center' },
  btnOff:     { backgroundColor: colors.glassLine },
  btnText:    { fontSize: 16, fontWeight: '700', color: colors.onPadCta },
  btnTextOff: { color: colors.onDark },
  link:       { alignSelf: 'center', minHeight: 44, paddingHorizontal: 20, borderRadius: 22, backgroundColor: colors.glass, justifyContent: 'center' },
  linkText:   { fontSize: 15, fontWeight: '600', color: colors.onDark },
})
