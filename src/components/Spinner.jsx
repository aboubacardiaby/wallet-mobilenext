import { ActivityIndicator } from 'react-native'

export default function Spinner({ size = 'md', color = '#6D2FE0' }) {
  const sz = size === 'sm' ? 'small' : size === 'lg' ? 'large' : 'small'
  return <ActivityIndicator size={sz} color={color} />
}
