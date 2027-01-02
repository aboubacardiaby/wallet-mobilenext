// The person's initials in a circle. The app does not store profile photos yet.
// `onDark` is for the dark top of a page.
import { StyleSheet, Text, View } from 'react-native'
import { useAuth } from '../context/AuthContext'
import { colors } from '../theme/colors'

export default function Avatar({ size = 26, active, onDark }) {
  const { user } = useAuth()
  const initials = user?.full_name?.trim()
    ? user.full_name.trim().split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase()
    : (user?.email?.[0] || 'U').toUpperCase()
  return (
    <View style={[s.circle, { width: size, height: size, borderRadius: size / 2 }, active && s.active, onDark && s.onDark]} importantForAccessibility="no-hide-descendants" aria-hidden>
      <Text style={[s.text, { fontSize: size * 0.38 }, onDark && s.textOnDark]} allowFontScaling={false}>{initials}</Text>
    </View>
  )
}

const s = StyleSheet.create({
  circle:     { backgroundColor: colors.textSoft, alignItems: 'center', justifyContent: 'center' },
  active:     { backgroundColor: colors.primary },
  onDark:     { backgroundColor: colors.action },
  text:       { fontWeight: '700', color: colors.onDark },
  textOnDark: { color: colors.onAction },
})
