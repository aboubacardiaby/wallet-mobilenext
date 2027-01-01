import { useState, useRef } from 'react'
import { ScrollView, StyleSheet, Text, TouchableOpacity, View, useWindowDimensions } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useNavigation } from '@react-navigation/native'
import AsyncStorage from '@react-native-async-storage/async-storage'
import PurpleGlow from '../components/PurpleGlow'
import { SecureArt, SendArt, TrackArt } from '../components/WelcomeArt'
import { Button, ui } from '../components/ui'
import { colors } from '../theme/colors'


const SLIDES = [
  {
    Art: SendArt,
    title: 'Send money home',
    body: 'Transfer money to friends and family across Africa in under a minute.',
  },
  {
    Art: SecureArt,
    title: 'Secure by design',
    body: 'Every transfer is protected by PIN and bank-grade encryption.',
  },
  {
    Art: TrackArt,
    title: 'Track it all',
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
    <View style={[ui.page, { paddingTop: insets.top, paddingBottom: insets.bottom + 24 }]}>
      <PurpleGlow />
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
          <View key={title} style={[s.slide, { width }]}>
            <Art />
            <Text style={s.title}>{title}</Text>
            <Text style={s.body}>{body}</Text>
          </View>
        ))}
      </ScrollView>

      <View style={s.dots}>
        {SLIDES.map((slide, i) => (
          <TouchableOpacity
            key={slide.title}
            style={s.dotBtn}
            onPress={() => scrollRef.current?.scrollTo({ x: i * width, animated: true })}
            accessibilityRole="button"
            accessibilityLabel={`Page ${i + 1}: ${slide.title}`}
            accessibilityState={{ selected: i === active }}
          >
            <View style={[s.dot, i === active && s.dotActive]} />
          </TouchableOpacity>
        ))}
      </View>
      <View style={ui.column}>
        <Button title="Create account" kind="secondary" onPress={() => finish('Register')} style={s.create} />
        <TouchableOpacity style={s.signIn} onPress={() => finish('Login')} activeOpacity={0.7} accessibilityRole="button">
          <Text style={s.signInText}>Sign in</Text>
        </TouchableOpacity>
      </View>
    </View>
  )
}

const s = StyleSheet.create({
  slide:     { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 32 },
  title:     { marginTop: 28, fontSize: 28, fontWeight: '700', color: colors.onDark, marginBottom: 10, textAlign: 'center' },
  body:      { maxWidth: 340, fontSize: 16, lineHeight: 24, color: colors.onDarkSoft, textAlign: 'center' },
  create:     { borderColor: colors.card, borderRadius: 26 },
  signIn:     { minHeight: 52, marginTop: 12, borderRadius: 26, borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.5)', alignItems: 'center', justifyContent: 'center' },
  signInText: { fontSize: 16, fontWeight: '600', color: colors.onDark },
  dots:      { flexDirection: 'row', justifyContent: 'center', marginBottom: 12 },
  dotBtn:    { minWidth: 36, height: 44, alignItems: 'center', justifyContent: 'center' },
  dot:       { width: 8, height: 8, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.4)' },
  dotActive: { backgroundColor: colors.onDark, width: 20 },
})
