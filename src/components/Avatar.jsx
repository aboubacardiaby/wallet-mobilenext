// The person's initials in a circle. The app does not store profile photos yet.
import { StyleSheet, Text, View } from 'react-native'
import { useAuth } from '../context/AuthContext'
import { colors } from '../theme/colors'

export default function Avatar({ size = 26, active }) {
  const { user } = useAuth()
  const initials = user?.full_name
    ? user.full_name.split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase()
    : (user?.email?.[0] || 'U').toUpperCase()
  return (
    <View style={[s.circle, { width: size, height: size, borderRadius: size / 2 }, active && s.active]}>
      <Text style={[s.text, { fontSize: size * 0.4 }]} allowFontScaling={false}>{initials}</Text>
    </View>
  )
}

const s = StyleSheet.create({
  circle: { backgroundColor: colors.textSoft, alignItems: 'center', justifyContent: 'center' },
  active: { backgroundColor: colors.primary },
  text:   { fontWeight: '700', color: colors.onDark },
})
