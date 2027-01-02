import { useCallback } from 'react'
import { BackHandler } from 'react-native'
import { useFocusEffect } from '@react-navigation/native'

// On the second step, the phone's own back button returns to the first one, like the arrow does.
export default function useStepBack(active, goBack) {
  useFocusEffect(useCallback(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!active) return false
      goBack()
      return true
    })
    return () => sub.remove()
  }, [active, goBack]))
}
