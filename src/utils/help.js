import { Alert, Linking } from 'react-native'

export const SUPPORT_EMAIL = 'support@kalipay.com'

export function openHelp() {
  Alert.alert('Help and support', `Write to ${SUPPORT_EMAIL} and tell us what happened. Never send your PIN.`, [
    { text: 'Close', style: 'cancel' },
    { text: 'Write email', onPress: () => Linking.openURL(`mailto:${SUPPORT_EMAIL}`).catch(() => {}) },
  ])
}
