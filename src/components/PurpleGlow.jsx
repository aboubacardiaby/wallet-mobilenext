// The purple background behind headers. Our own drawing, made in code: no outside artwork.
// Place it first inside a view that has `overflow: 'hidden'`. It is always as tall as the window,
// so a short header and a full page show the same picture and nothing jumps between pages.
import { memo, useId, useRef } from 'react'
import { Dimensions, Platform, StyleSheet, View, useWindowDimensions } from 'react-native'
import { StatusBar } from 'expo-status-bar'
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg'
import { colors } from '../theme/colors'

// Soft lights over the purple: violet in the middle, a cool one left, a warm one right.
const LIGHTS = [
  { key: 'v', color: colors.glow, opacity: '0.6',  cx: '0.55', cy: '0.2', rx: '0.75', ry: '0.5' },
  { key: 'c', color: colors.glowLeft,   opacity: '0.55', cx: '0',    cy: '0.7',  rx: '0.6', ry: '0.35' },
  { key: 'w', color: colors.glowRight,   opacity: '0.6',  cx: '1',    cy: '0.75', rx: '0.6', ry: '0.35' },
]

// Drawn once: it is large, and would slow down typing if every digit drew it again.
export default memo(function PurpleGlow() {
  // Several screens stay open at once in the tabs, so each drawing needs its own ids.
  const id = useId().replace(/:/g, '')
  // The window gets shorter when the keyboard opens; the background should not move then.
  // On Android it also leaves out the phone's own bars, which this app draws behind.
  const tallest = useRef(Platform.OS === 'web' ? 0 : Dimensions.get('screen').height)
  tallest.current = Math.max(tallest.current, useWindowDimensions().height)
  return (
    <View style={[StyleSheet.absoluteFill, s.base]}>
      <StatusBar style="light" />
      <Svg width="100%" height={tallest.current} style={s.picture}>
        <Defs>
          <LinearGradient id={`a${id}`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={colors.deep} />
            <Stop offset="1" stopColor={colors.deepEnd} />
          </LinearGradient>
          {LIGHTS.map(({ key, color, opacity, ...shape }) => (
            <RadialGradient key={key} id={`${key}${id}`} {...shape} fx={shape.cx} fy={shape.cy}>
              <Stop offset="0" stopColor={color} stopOpacity={opacity} />
              <Stop offset="1" stopColor={color} stopOpacity="0" />
            </RadialGradient>
          ))}
        </Defs>
        <Rect width="100%" height="100%" fill={`url(#a${id})`} />
        {LIGHTS.map(({ key }) => <Rect key={key} width="100%" height="100%" fill={`url(#${key}${id})`} />)}
      </Svg>
    </View>
  )
})

const s = StyleSheet.create({
  picture: { flexShrink: 0 }, // a short header shows the top of it, not a squeezed copy
  base: { backgroundColor: colors.deep, pointerEvents: 'none', overflow: 'hidden' },
})
