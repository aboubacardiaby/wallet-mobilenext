import { View, Text, TouchableOpacity, StyleSheet } from 'react-native'
import { AlertCircle, RefreshCw } from 'lucide-react-native'
import { colors } from '../theme/colors'

export default function ErrorState({ title, sub, onRetry }) {
  return (
    <View style={s.wrap}>
      <View style={s.iconWrap}>
        <AlertCircle size={32} color={colors.bad} />
      </View>
      <Text style={s.title}>{title || 'Something went wrong'}</Text>
      <Text style={s.sub}>{sub || 'Could not load the data. Try again.'}</Text>
      {onRetry && (
        <TouchableOpacity style={s.btn} onPress={onRetry} activeOpacity={0.85} accessibilityRole="button">
          <RefreshCw size={16} color={colors.card} />
          <Text style={s.btnText}>Try again</Text>
        </TouchableOpacity>
      )}
    </View>
  )
}

const s = StyleSheet.create({
  wrap:     { alignItems: 'center', padding: 32 },
  iconWrap: { width: 64, height: 64, borderRadius: 20, backgroundColor: colors.badSoft, alignItems: 'center', justifyContent: 'center', marginBottom: 16 },
  title:    { fontSize: 16, fontWeight: '700', color: colors.text },
  sub:      { fontSize: 13, color: colors.textSoft, textAlign: 'center', marginTop: 6, marginBottom: 16 },
  btn:      { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.primary, borderRadius: 24, paddingHorizontal: 20, paddingVertical: 12 },
  btnText:  { color: colors.card, fontSize: 14, fontWeight: '700' },
})
