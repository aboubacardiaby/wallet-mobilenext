// On a wide browser window the app keeps the width of a phone, on the same purple background.
import { Platform, StyleSheet, View, useWindowDimensions } from 'react-native'
import PurpleGlow from './PurpleGlow'
import { colors } from '../theme/colors'

export const APP_WIDTH = 480
const isWide = (width) => Platform.OS === 'web' && width > 600

export function useAppWidth() {
  const { width } = useWindowDimensions()
  return isWide(width) ? APP_WIDTH : width
}

export default function AppFrame({ children }) {
  const wide = isWide(useWindowDimensions().width)
  return (
    <View style={s.fill}>
      {wide && <PurpleGlow />}
      <View style={[s.fill, wide && s.phone]}>{children}</View>
    </View>
  )
}

const s = StyleSheet.create({
  fill:  { flex: 1, backgroundColor: colors.deep },
  phone: { width: '100%', maxWidth: APP_WIDTH, alignSelf: 'center', overflow: 'hidden', boxShadow: '0 0 60px rgba(0,0,0,0.35)' },
})
