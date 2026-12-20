import { useRef } from 'react'
import { Alert, Platform } from 'react-native'

// "12,50" and "12.50" are both 12.5. Anything unclear, such as "1,000", gives 0 (invalid).
export function parseAmount(text) {
  const t = String(text ?? '').replace(/\s/g, '')
  return /^\d+([.,]\d{1,2})?$/.test(t) ? parseFloat(t.replace(',', '.')) : 0
}

// In these countries the leading 0 is part of the number, even from abroad.
const KEEPS_ZERO = ['+225', '+229', '+39']

// The API only finds accounts by full international number.
export function toInternational(phone, dial) {
  const p = String(phone ?? '').replace(/[\s\-().]/g, '')
  if (!p || p.startsWith('+')) return p
  if (p.startsWith('00')) return '+' + p.slice(2)
  const code = dial.slice(1)
  if (p.startsWith(code) && p.length >= code.length + 8) return '+' + p
  return dial + (KEEPS_ZERO.includes(dial) ? p : p.replace(/^0+/, ''))
}

// One Idempotency-Key per payment. If the answer gets lost, pressing the button again sends
// the same key, so the API returns the first payment instead of paying twice.
export function usePaymentKey() {
  const current = useRef(null)
  return {
    headersFor(...details) {
      const id = JSON.stringify(details)
      if (current.current?.id !== id) {
        const random = () => Math.random().toString(36).slice(2)
        current.current = { id, key: `app-${Date.now()}-${random()}${random()}` }
      }
      return { headers: { 'Idempotency-Key': current.current.key } }
    },
    // Call after each answer. Without one, or after a server error, the payment may have gone
    // through. A refused sign-in, PIN or "too many requests" says nothing about an earlier try.
    answered(err) {
      const unknown = err && (!err.response || err.response.status >= 500 || [401, 403, 429].includes(err.response.status))
      if (!unknown) current.current = null
    },
  }
}

export function paymentError(err, fallback) {
  if (!err.response) return 'No answer from the server. Check your history, then try again.'
  return err.response.data?.detail || fallback
}

// Alert.alert does nothing in the web version.
export function confirmAction(title, message, actionLabel, onConfirm) {
  if (Platform.OS === 'web') {
    if (window.confirm(`${title}\n\n${message}`)) onConfirm()
    return
  }
  Alert.alert(title, message, [
    { text: 'Cancel', style: 'cancel' },
    { text: actionLabel, style: 'destructive', onPress: onConfirm },
  ])
}
