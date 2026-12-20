import { useState } from 'react'
import { KeyboardAvoidingView, Modal, Platform, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native'

// const { askPin, pinPrompt } = usePinPrompt()
// Render {pinPrompt} somewhere, then: const pin = await askPin('Send $ 20')   // null when cancelled
export function usePinPrompt() {
  const [request, setRequest] = useState(null)
  const askPin = title => new Promise(resolve => setRequest({ title, resolve }))
  const finish = pin => { request.resolve(pin); setRequest(null) }
  return { askPin, pinPrompt: request && <PinPrompt title={request.title} onFinish={finish} /> }
}

// The API checks the PIN with every payment that takes money out of the wallet.
export const withPin = (pin, config = {}) => ({ ...config, headers: { ...config.headers, 'X-Wallet-PIN': pin } })

function PinPrompt({ title, onFinish }) {
  const [pin, setPin] = useState('')
  const ready = /^\d{4,6}$/.test(pin)
  const confirm = () => { if (ready) onFinish(pin) }
  return (
    <Modal transparent animationType="fade" onRequestClose={() => onFinish(null)}>
      <KeyboardAvoidingView style={s.backdrop} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={s.card}>
          <Text style={s.title}>{title}</Text>
          <Text style={s.sub}>Enter your PIN to confirm</Text>
          <TextInput
            style={s.input} placeholder="••••" placeholderTextColor="#9CA3AF" accessibilityLabel="PIN"
            secureTextEntry autoFocus keyboardType="number-pad" autoComplete="off" maxLength={6}
            value={pin} onChangeText={setPin} onSubmitEditing={confirm}
          />
          <View style={s.row}>
            <TouchableOpacity style={[s.btn, s.cancel]} onPress={() => onFinish(null)}>
              <Text style={s.cancelText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[s.btn, s.confirm, !ready && s.disabled]} onPress={confirm} disabled={!ready}>
              <Text style={s.confirmText}>Confirm</Text>
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  )
}

const s = StyleSheet.create({
  backdrop:    { flex: 1, backgroundColor: 'rgba(17,24,39,0.6)', alignItems: 'center', justifyContent: 'center', padding: 24 },
  card:        { width: '100%', maxWidth: 360, backgroundColor: '#fff', borderRadius: 20, padding: 20 },
  title:       { fontSize: 18, fontWeight: '700', color: '#111827', textAlign: 'center' },
  sub:         { fontSize: 14, color: '#6B7280', textAlign: 'center', marginTop: 4, marginBottom: 16 },
  input:       { borderWidth: 1.5, borderColor: '#E5E7EB', borderRadius: 14, paddingVertical: 13, fontSize: 24, letterSpacing: 12, textAlign: 'center', color: '#111827' },
  row:         { flexDirection: 'row', gap: 10, marginTop: 16 },
  btn:         { flex: 1, borderRadius: 14, paddingVertical: 14, alignItems: 'center' },
  cancel:      { backgroundColor: '#F3F4F6' },
  cancelText:  { fontSize: 15, fontWeight: '600', color: '#374151' },
  confirm:     { backgroundColor: '#4F46E5' },
  confirmText: { fontSize: 15, fontWeight: '700', color: '#fff' },
  disabled:    { opacity: 0.5 },
})
