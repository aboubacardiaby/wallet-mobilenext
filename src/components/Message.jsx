// The short messages that slide in at the top, shown with Toast.show() anywhere in the app.
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Toast from 'react-native-toast-message'
import { Bell, Check, Info, X } from 'lucide-react-native'
import { useAppWidth } from './AppFrame'
import { colors } from '../theme/colors'

const LOOKS = {
  success: { Icon: Check, color: colors.good },
  error:   { Icon: X, color: colors.bad },
  info:    { Icon: Info, color: colors.primary },
  alert:   { Icon: Bell, color: colors.primary },
}

function Message({ type, text1, text2, hide, onPress }) {
  const width = useAppWidth()
  const { Icon, color } = LOOKS[type]
  return (
    <TouchableOpacity style={[s.box, { width: width - 32 }]} onPress={() => { hide(); onPress?.() }} activeOpacity={0.9} accessibilityRole="alert" accessibilityLiveRegion="polite">
      <View style={[s.icon, { backgroundColor: color }]}><Icon size={18} color={colors.onDark} strokeWidth={3} /></View>
      <View style={s.texts}>
        <Text style={s.title} numberOfLines={3}>{text1}</Text>
        {text2 ? <Text style={s.sub} numberOfLines={3}>{text2}</Text> : null}
      </View>
    </TouchableOpacity>
  )
}

const config = Object.fromEntries(Object.keys(LOOKS).map(type => [type, props => <Message {...props} type={type} />]))

export default function Messages() {
  const { top } = useSafeAreaInsets()
  return <Toast config={config} topOffset={top + 12} visibilityTime={3500} />
}

const s = StyleSheet.create({
  box:   { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, paddingVertical: 12, paddingHorizontal: 14, borderRadius: 18, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card, shadowColor: colors.deep, shadowOpacity: 0.18, shadowRadius: 20, shadowOffset: { width: 0, height: 8 }, elevation: 8 },
  icon:  { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  texts: { flex: 1, minWidth: 0 },
  title: { fontSize: 15, lineHeight: 20, fontWeight: '600', color: colors.text },
  sub:   { marginTop: 2, fontSize: 13, lineHeight: 18, color: colors.textSoft },
})
