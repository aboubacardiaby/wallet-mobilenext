import { useCallback, useEffect, useRef } from 'react'
import { AppState } from 'react-native'
import { useFocusEffect } from '@react-navigation/native'

// Keeps a page up to date by itself: asks when the page opens, when the app comes back to the front,
// and every few seconds while someone looks at it. `refresh(true)` is a quiet one in between.
export default function useLive(refresh, everyMs) {
  const latest = useRef(refresh)
  useEffect(() => { latest.current = refresh })

  useFocusEffect(useCallback(() => {
    latest.current(false)
    const timer = setInterval(() => { if (AppState.currentState === 'active') latest.current(true) }, everyMs)
    const sub = AppState.addEventListener('change', state => { if (state === 'active') latest.current(true) })
    return () => { clearInterval(timer); sub.remove() }
  }, [everyMs]))
}
