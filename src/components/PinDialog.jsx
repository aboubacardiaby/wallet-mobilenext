// A small window over the page that asks for the PIN before money moves.
// It is drawn inside the page (not as a Modal), so it also works on top of an open sheet: put it last.
import { useEffect, useRef, useState } from 'react'
import { BackHandler, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native'
import { Lock } from 'lucide-react-native'
import { Button, ui } from './ui'
import { padInput, pad } from './PadPage'
import { colors } from '../theme/colors'

const LENGTH = 4

// onConfirm(pin) does the work, by itself after the last digit. The button is there to try again.
// `error` is shown under the PIN, which is then typed again.
export default function PinDialog({ visible, ...props }) {
  return visible ? <Window {...props} /> : null
}

function Window({ sub, action = 'Confirm', error, busy, onConfirm, onClose }) {
  const [pin, setPin] = useState('')
  const input = useRef(null)
  const ready = pin.length === LENGTH && !busy

  useEffect(() => { if (error) setPin('') }, [error])

  const type = (text) => {
    const next = text.replace(/\D/g, '').slice(0, LENGTH)
    if (busy || next === pin) return // one more key after the last digit must not send again
    setPin(next)
    if (next.length === LENGTH) onConfirm(next)
  }

  useEffect(() => {
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!busy) onClose()
      return true
    })
    return () => back.remove()
  }, [busy, onClose])

  return (
    <KeyboardAvoidingView style={dialog.overlay} behavior={Platform.OS === 'ios' ? 'padding' : undefined} accessibilityViewIsModal>
      <Pressable style={StyleSheet.absoluteFill} onPress={busy ? undefined : onClose} accessibilityRole="button" accessibilityLabel="Close" />
      <View style={dialog.box}>
        <View style={dialog.icon}><Lock size={22} color={colors.primary} /></View>
        <Text style={dialog.title}>Enter your PIN</Text>
        {sub ? <Text style={[ui.body, dialog.center]}>{sub}</Text> : null}

        <Pressable style={s.slots} onPress={() => input.current?.focus()} accessible={false}>
          {Array.from({ length: LENGTH }, (_, i) => (
            <View key={i} style={[s.slot, i === pin.length && !busy && s.slotNext, error && !pin && s.slotBad]}>
              {pin[i] ? <View style={s.dot} /> : null}
            </View>
          ))}
          <TextInput
            {...padInput}
            ref={input}
            style={pad.hidden}
            value={pin}
            onChangeText={type}
            onSubmitEditing={() => ready && onConfirm(pin)}
            showSoftInputOnFocus
            inputMode="numeric"
            editable={!busy}
            secureTextEntry
            autoComplete="new-password" // or the browser fills in a saved login
            caretHidden
            autoFocus
            accessibilityLabel={`PIN, ${pin.length} of ${LENGTH} digits entered`}
          />
        </Pressable>
        {error && !pin ? <Text style={s.error} accessibilityLiveRegion="polite">{error}</Text> : null}

        <View style={dialog.buttons}>
          <Button title="Cancel" kind="secondary" onPress={onClose} disabled={busy} style={ui.flex} />
          <Button title={action} onPress={() => onConfirm(pin)} disabled={!ready} loading={busy} style={ui.flex} />
        </View>
      </View>
    </KeyboardAvoidingView>
  )
}

const dialog = StyleSheet.create({
  overlay:  { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center', padding: 20, backgroundColor: colors.overlay },
  box:      { width: '100%', maxWidth: 360, alignItems: 'center', padding: 20, borderRadius: 24, backgroundColor: colors.card },
  icon:     { width: 48, height: 48, borderRadius: 24, marginBottom: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primarySoft },
  title:    { marginBottom: 4, fontSize: 18, fontWeight: '700', color: colors.text },
  center:   { textAlign: 'center' },
  buttons:  { flexDirection: 'row', alignSelf: 'stretch', gap: 12, marginTop: 24 },
})

const s = StyleSheet.create({
  slots:    { flexDirection: 'row', gap: 12, marginTop: 20 },
  slot:     { width: 52, height: 56, borderRadius: 16, borderWidth: 1.5, borderColor: colors.tint, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.tint },
  slotNext: { borderColor: colors.primary },
  slotBad:  { borderColor: colors.bad },
  dot:      { width: 14, height: 14, borderRadius: 7, backgroundColor: colors.primary },
  error:    { marginTop: 12, fontSize: 14, lineHeight: 20, color: colors.bad, textAlign: 'center' },
})
