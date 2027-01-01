import { useState, useRef } from 'react'
import { Platform, ScrollView, StyleSheet, Text, TouchableOpacity, View, useWindowDimensions } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useNavigation } from '@react-navigation/native'
import AsyncStorage from '@react-native-async-storage/async-storage'
import PurpleGlow from '../components/PurpleGlow'
import { SecureArt, SendArt, TrackArt } from '../components/WelcomeArt'
import { ui } from '../components/ui'
import { colors } from '../theme/colors'

const SLIDES = [
  {
    Art: SendArt,
    title: ['Send Money', 'Back Home'],
    body: 'Transfer money to friends and family across Africa in under a minute.',
  },
  {
    Art: SecureArt,
    title: ['Secure', 'By Design'],
    body: 'Every transfer is protected by PIN and bank-grade encryption.',
  },
  {
    Art: TrackArt,
    title: ['Track', 'It All'],
    body: 'Watch live rates and follow every transaction from send to delivery.',
  },
]

export default function OnboardingScreen() {
  const navigation = useNavigation()
  const insets = useSafeAreaInsets()
  const { width } = useWindowDimensions()
  const [active, setActive] = useState(0)
  const scrollRef = useRef(null)

  const onScroll = (e) => {
    const x = e.nativeEvent.contentOffset.x
    const index = Math.round(x / width)
    if (index !== active) setActive(index)
  }

  // Create account opens on top of Sign in, so going back lands there.
  const finish = async (screen) => {
    await AsyncStorage.setItem('has_seen_onboarding', '1')
    navigation.replace('Login')
    if (screen === 'Register') navigation.navigate('Register')
  }

  return (
    <View style={[ui.page, { paddingTop: insets.top, paddingBottom: insets.bottom + 4 }]}>
      <PurpleGlow />
      <View style={ui.column}><Text style={s.brand}>Kalipeh</Text></View>
      <ScrollView
        ref={scrollRef}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onScroll={onScroll}
        scrollEventThrottle={32}
        contentContainerStyle={{ flexGrow: 1 }}
      >
        {SLIDES.map(({ Art, title, body }) => (
          <View key={body} style={[s.slide, { width }]}>
            <View style={s.art}><Art /></View>
            <View style={s.words}>
              <Text style={s.title} accessibilityRole="header">
                {title[0]}{'\n'}<Text style={s.titleStrong}>{title[1]}</Text>
              </Text>
              <Text style={s.body}>{body}</Text>
            </View>
          </View>
        ))}
      </ScrollView>

      <View style={[ui.column, s.buttons]}>
        <TouchableOpacity style={[s.btn, s.signIn]} onPress={() => finish('Login')} activeOpacity={0.7} accessibilityRole="button">
          <Text style={s.btnText}>Sign in</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[s.btn, s.create]} onPress={() => finish('Register')} activeOpacity={0.8} accessibilityRole="button">
          <Text style={s.btnText}>Create account</Text>
        </TouchableOpacity>
      </View>
      <View style={s.dots}>
        {SLIDES.map((slide, i) => (
          <TouchableOpacity
            key={slide.body}
            style={s.dotBtn}
            onPress={() => scrollRef.current?.scrollTo({ x: i * width, animated: true })}
            accessibilityRole="button"
            accessibilityLabel={`Page ${i + 1}: ${slide.title.join(' ')}`}
            accessibilityState={{ selected: i === active }}
          >
            <View style={[s.dot, i === active && s.dotActive]} />
          </TouchableOpacity>
        ))}
      </View>
    </View>
  )
}

const SERIF = Platform.select({ android: 'serif', default: 'Georgia' })
const SANS  = Platform.select({ android: 'sans-serif', ios: 'System', default: 'system-ui, sans-serif' })

const s = StyleSheet.create({
  brand:       { marginTop: 20, fontSize: 22, fontWeight: '700', color: colors.onDark },
  slide:       { flex: 1, overflow: 'hidden' },
  art:         { flex: 1, alignItems: 'center', justifyContent: 'center' },
  words:       { width: '100%', maxWidth: 600, alignSelf: 'center', paddingHorizontal: 20 },
  title:       { fontFamily: SERIF, fontStyle: 'italic', fontSize: 36, lineHeight: 42, color: colors.onDark, marginBottom: 12 },
  titleStrong: { fontFamily: SANS, fontWeight: '800' },
  body:        { maxWidth: 320, fontSize: 15, lineHeight: 22, color: colors.onDarkSoft },
  buttons:     { marginTop: 24, gap: 12 },
  btn:         { minHeight: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  signIn:      { borderWidth: 1, borderColor: 'rgba(255,255,255,0.6)' },
  create:      { backgroundColor: colors.violet },
  btnText:     { fontSize: 16, fontWeight: '600', color: colors.onDark },
  dots:      { flexDirection: 'row', justifyContent: 'center', marginTop: 4 },
  dotBtn:    { minWidth: 36, height: 44, alignItems: 'center', justifyContent: 'center' },
  dot:       { width: 8, height: 8, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.4)' },
  dotActive: { backgroundColor: colors.onDark, width: 20 },
})
