import { ActivityIndicator } from 'react-native'
import { colors } from '../theme/colors'

export default function Spinner({ size = 'md', color = colors.primary }) {
  const sz = size === 'sm' ? 'small' : size === 'lg' ? 'large' : 'small'
  return <ActivityIndicator size={sz} color={color} />
}
