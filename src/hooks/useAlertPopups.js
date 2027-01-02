import { useEffect } from 'react'
import { AppState } from 'react-native'
import Toast from 'react-native-toast-message'
import api from '../api/client'
import { popups, startPopups } from '../utils/popups'
import { useOpenedPush } from '../utils/push'

const EVERY_MS = 20000

// Shows new alerts at the top of the screen while the app is open. When the phone gets push messages it
// shows them itself, also while the app is closed.
export default function useAlertPopups(openAlerts) {
  useOpenedPush(openAlerts)

  useEffect(() => {
    let seen = null // the alerts that were already there are not news
    let stopped = false

    const check = async () => {
      if (AppState.currentState !== 'active') return
      try {
        const { data } = await api.get('notifications?limit=10')
        if (stopped) return
        const alerts = data.notifications || []
        const fresh = seen ? alerts.filter(a => !a.is_read && !seen.has(a.id)) : []
        seen = new Set([...(seen || []), ...alerts.map(a => a.id)])
        if (!fresh.length || !popups.on || popups.push) return
        const [alert] = fresh
        Toast.show({
          type: 'alert',
          text1: fresh.length > 1 ? `${fresh.length} new notifications` : alert.title,
          text2: alert.message,
          visibilityTime: 6000,
          onPress: openAlerts,
        })
      } catch { /* try again next time */ }
    }

    startPopups().then(check)
    const timer = setInterval(check, EVERY_MS)
    const sub = AppState.addEventListener('change', state => { if (state === 'active') check() })
    return () => {
      stopped = true
      clearInterval(timer)
      sub.remove()
    }
  }, [])
}
