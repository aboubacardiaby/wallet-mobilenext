// Lets the content of a page fade in softly while the purple background stays still.
import { useEffect, useRef } from 'react'
import { AccessibilityInfo, Animated, Easing, Platform } from 'react-native'

// People who turned animations off on their phone get none.
let still = false
AccessibilityInfo.isReduceMotionEnabled?.().then(on => { still = !!on }).catch(() => {})

export default function Enter({ style, children }) {
  const progress = useRef(new Animated.Value(still ? 1 : 0)).current
  useEffect(() => {
    Animated.timing(progress, {
      toValue: 1, duration: still ? 0 : 240, easing: Easing.out(Easing.cubic), useNativeDriver: Platform.OS !== 'web',
    }).start()
  }, [progress])
  const translateY = progress.interpolate({ inputRange: [0, 1], outputRange: [14, 0] })
  return <Animated.View style={[style, { opacity: progress, transform: [{ translateY }] }]}>{children}</Animated.View>
}
