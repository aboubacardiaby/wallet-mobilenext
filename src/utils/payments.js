import { useRef } from 'react'
import { Alert, Platform } from 'react-native'

export { parseAmount, toInternational } from './numbers'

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
