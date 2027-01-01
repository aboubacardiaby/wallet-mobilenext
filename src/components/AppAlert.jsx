// Questions and messages in the app's own style, for every `Alert.alert(title, message, buttons)`.
// Put it once, at the end of the app. An iPhone keeps its own alert: it cannot show ours over an open sheet.
import { useEffect, useState } from 'react'
import { Alert, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { colors } from '../theme/colors'

export default function AppAlert() {
  const [waiting, setWaiting] = useState([]) // one is shown, the next ones wait

  useEffect(() => {
    if (Platform.OS === 'ios') return undefined
    const own = Alert.alert
    Alert.alert = (title, message, buttons) => setWaiting(list => [...list, { title, message, buttons: buttons?.length ? buttons : [{ text: 'OK' }] }])
    return () => { Alert.alert = own }
  }, [])

  const alert = waiting[0]
  if (!alert) return null

  const close = (button) => {
    setWaiting(list => list.slice(1))
    button?.onPress?.()
  }
  // The safe answer first, so it stands on the left, or last in a column.
  const { title, message } = alert
  const cancel = alert.buttons.filter(b => b.style === 'cancel')
  const others = alert.buttons.filter(b => b.style !== 'cancel')
  const column = alert.buttons.length > 2 || alert.buttons.some(b => b.text.length > 14)
  const buttons = column ? [...others, ...cancel] : [...cancel, ...others]

  return (
    <Modal visible transparent animationType="fade" statusBarTranslucent onRequestClose={() => close()}>
      <View style={s.overlay} accessibilityViewIsModal>
        <Pressable style={StyleSheet.absoluteFill} onPress={() => close()} accessibilityRole="button" accessibilityLabel="Close" />
        <View style={s.box} accessibilityRole="alert">
          <ScrollView style={s.scroll} contentContainerStyle={s.words}>
            <Text style={s.title}>{title}</Text>
            {message ? <Text style={s.message}>{message}</Text> : null}
          </ScrollView>
          <View style={!column && s.row}>
            {buttons.map((b, i) => (
              <TouchableOpacity
                key={b.text}
                style={[s.button, column ? s.lineTop : s.half, !column && i > 0 && s.lineLeft]}
                onPress={() => close(b)}
                activeOpacity={0.6}
                accessibilityRole="button"
              >
                <Text style={[s.text, b.style === 'cancel' && s.textCancel, b.style === 'destructive' && s.textDanger]}>{b.text}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      </View>
    </Modal>
  )
}

const s = StyleSheet.create({
  overlay:    { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 20, backgroundColor: colors.overlay },
  box:        { width: '100%', maxWidth: 288, maxHeight: '80%', borderRadius: 18, backgroundColor: colors.card, overflow: 'hidden' },
  scroll:     { flexGrow: 0, flexShrink: 1 },
  words:      { paddingHorizontal: 20, paddingVertical: 16 },
  title:      { fontSize: 16, lineHeight: 22, fontWeight: '700', color: colors.text, textAlign: 'center' },
  message:    { marginTop: 4, fontSize: 14, lineHeight: 20, color: colors.textSoft, textAlign: 'center' },
  row:        { flexDirection: 'row', borderTopWidth: 1, borderTopColor: colors.line },
  half:       { flex: 1 },
  button:     { minHeight: 46, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 },
  lineTop:    { borderTopWidth: 1, borderTopColor: colors.line },
  lineLeft:   { borderLeftWidth: 1, borderLeftColor: colors.line },
  text:       { fontSize: 15, fontWeight: '700', color: colors.primary },
  textCancel: { fontWeight: '600', color: colors.textSoft },
  textDanger: { color: colors.bad },
})
