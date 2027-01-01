// The purple background behind headers. Our own drawing, made in code: no outside artwork.
// Place it first inside a view that has `overflow: 'hidden'`.
import { useId } from 'react'
import { StyleSheet, View } from 'react-native'
import { StatusBar } from 'expo-status-bar'
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg'
import { colors } from '../theme/colors'

export default function PurpleGlow() {
  // Several screens stay open at once in the tabs, so each drawing needs its own ids.
  const id = useId().replace(/:/g, '')
  return (
    <View style={[StyleSheet.absoluteFill, s.base]}>
      <StatusBar style="light" />
      <Svg width="100%" height="100%">
        <Defs>
          <LinearGradient id={`a${id}`} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={colors.deep} />
            <Stop offset="1" stopColor={colors.deepEnd} />
          </LinearGradient>
          <RadialGradient id={`b${id}`} cx="0.9" cy="0" rx="0.8" ry="0.9" fx="0.9" fy="0">
            <Stop offset="0" stopColor={colors.glow} stopOpacity="0.55" />
            <Stop offset="1" stopColor={colors.glow} stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Rect width="100%" height="100%" fill={`url(#a${id})`} />
        <Rect width="100%" height="100%" fill={`url(#b${id})`} />
      </Svg>
    </View>
  )
}

const s = StyleSheet.create({
  base: { backgroundColor: colors.deep, pointerEvents: 'none' },
})
