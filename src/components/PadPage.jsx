// The purple page used from the phone number to the PIN, so all those steps look the same:
// title and input in the middle, `below` under them, and the number pad at the bottom.
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { ArrowLeft } from 'lucide-react-native'
import Keypad from './Keypad'
import PurpleGlow from './PurpleGlow'
import Spinner from './Spinner'
import { noOutline, ui } from './ui'
import { colors } from '../theme/colors'

// For inputs filled by the number pad: the phone's own keyboard stays closed.
export const padInput = {
  showSoftInputOnFocus: false,
  inputMode: Platform.OS === 'web' ? 'none' : undefined,
}

export default function PadPage({ title, sub, error, busy, onBack, onKey, children, below }) {
  const insets = useSafeAreaInsets()
  return (
    <KeyboardAvoidingView style={pad.page} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <PurpleGlow />
      <ScrollView
        contentContainerStyle={[pad.content, { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 16 }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={pad.top}>
          {onBack && (
            <TouchableOpacity style={ui.backBtn} onPress={onBack} activeOpacity={0.7} accessibilityRole="button" accessibilityLabel="Go back">
              <ArrowLeft size={22} color={colors.onDark} />
            </TouchableOpacity>
          )}
        </View>
        <View style={pad.middle}>
          <Text style={pad.title} accessibilityRole="header">{title}</Text>
          {sub ? <Text style={pad.sub}>{sub}</Text> : null}
          <View style={pad.input}>{children}</View>
          <View style={pad.status}>
            {busy
              ? <Spinner size="sm" color={colors.onDark} />
              : error ? <Text style={pad.error} accessibilityLiveRegion="polite">{error}</Text> : null}
          </View>
        </View>
        <View style={pad.below}>{below}</View>
        {onKey && <Keypad onKey={onKey} decimal={false} disabled={busy} />}
      </ScrollView>
    </KeyboardAvoidingView>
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
  content: { flexGrow: 1, width: '100%', maxWidth: 480, alignSelf: 'center', paddingHorizontal: 20 },
  top:     { minHeight: 44 },
  // Starts at the top, so the title does not jump between steps.
  middle:  { flexGrow: 1, alignItems: 'center', paddingTop: 28, paddingBottom: 8 },
  title:   { fontSize: 26, fontWeight: '700', color: colors.onDark, textAlign: 'center' },
  sub:     { maxWidth: 320, marginTop: 6, fontSize: 15, lineHeight: 22, color: colors.onDarkSoft, textAlign: 'center' },
  input:   { width: '100%', alignItems: 'center', marginTop: 28 },
  status:  { minHeight: 44, marginTop: 8, justifyContent: 'center' },
  error:   { maxWidth: 320, fontSize: 14, lineHeight: 20, fontWeight: '600', color: '#FECACA', textAlign: 'center' },
  below:   { gap: 8, marginBottom: 16 },

  box:     { width: '100%', height: 58, flexDirection: 'row', alignItems: 'center', borderRadius: 18, borderWidth: 1, borderColor: 'rgba(255,255,255,0.28)', backgroundColor: 'rgba(255,255,255,0.14)' },
  text:    { flex: 1, minWidth: 0, alignSelf: 'stretch', paddingHorizontal: 16, paddingVertical: 0, fontSize: 20, fontWeight: '600', color: colors.onDark, fontVariant: ['tabular-nums'], ...noOutline },
  // Lies over drawn digits, so a real keyboard, paste and SMS fill-in still work.
  hidden:  { ...StyleSheet.absoluteFillObject, opacity: 0, ...noOutline },

  btn:        { height: 52, borderRadius: 26, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  btnOff:     { backgroundColor: 'rgba(255,255,255,0.3)' },
  btnText:    { fontSize: 16, fontWeight: '700', color: colors.text },
  btnTextOff: { color: colors.onDark },
  link:       { alignSelf: 'center', minHeight: 44, paddingHorizontal: 20, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.16)', justifyContent: 'center' },
  linkText:   { fontSize: 15, fontWeight: '600', color: colors.onDark },
})
