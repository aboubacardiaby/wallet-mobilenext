import { useState, useRef } from 'react'
import { Dimensions, ScrollView, StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useNavigation } from '@react-navigation/native'
import { Send, ShieldCheck, TrendingUp } from 'lucide-react-native'
import AsyncStorage from '@react-native-async-storage/async-storage'
import PurpleGlow from '../components/PurpleGlow'
import { Button, ui } from '../components/ui'
import { colors } from '../theme/colors'

const { width: SCREEN_W } = Dimensions.get('window')

const SLIDES = [
  {
    icon: Send,
    title: 'Send money home',
    body: 'Transfer money to friends and family across Africa in under a minute.',
  },
  {
    icon: ShieldCheck,
    title: 'Secure by design',
    body: 'Every transfer is protected by PIN and bank-grade encryption.',
  },
  {
    icon: TrendingUp,
    title: 'Track it all',
    body: 'Watch live rates and follow every transaction from send to delivery.',
  },
]

export default function OnboardingScreen() {
  const navigation = useNavigation()
  const insets = useSafeAreaInsets()
  const [active, setActive] = useState(0)
  const scrollRef = useRef(null)

  const onScroll = (e) => {
    const x = e.nativeEvent.contentOffset.x
    const index = Math.round(x / SCREEN_W)
    if (index !== active) setActive(index)
  }

  const finish = async () => {
    await AsyncStorage.setItem('has_seen_onboarding', '1')
    navigation.replace('Login')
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
        {SLIDES.map(({ icon: Icon, title, body }) => (
          <View key={title} style={[s.slide, { width: SCREEN_W }]}>
            <View style={s.icon}><Icon size={52} color={colors.onDark} strokeWidth={1.75} /></View>
            <Text style={s.title}>{title}</Text>
            <Text style={s.body}>{body}</Text>
          </View>
        ))}
      </ScrollView>

      <View style={s.dots}>
        {SLIDES.map((slide, i) => <View key={slide.title} style={[s.dot, i === active && s.dotActive]} />)}
      </View>
      <View style={ui.column}>
        <Button
          title={active === SLIDES.length - 1 ? 'Get started' : 'Skip'}
          kind="secondary"
          onPress={finish}
        />
      </View>
    </View>
  )
}

const s = StyleSheet.create({
  slide:     { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 32 },
  icon:      { width: 112, height: 112, borderRadius: 32, backgroundColor: 'rgba(255,255,255,0.14)', alignItems: 'center', justifyContent: 'center', marginBottom: 32 },
  title:     { fontSize: 26, fontWeight: '700', color: colors.onDark, marginBottom: 10, textAlign: 'center' },
  body:      { maxWidth: 340, fontSize: 16, lineHeight: 24, color: colors.onDarkSoft, textAlign: 'center' },
  dots:      { flexDirection: 'row', justifyContent: 'center', gap: 8, marginBottom: 28 },
  dot:       { width: 8, height: 8, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.4)' },
  dotActive: { backgroundColor: colors.onDark, width: 20 },
})
