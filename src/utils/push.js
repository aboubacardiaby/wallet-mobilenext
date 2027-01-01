import { useEffect } from 'react'
import { Platform } from 'react-native'
import AsyncStorage from '@react-native-async-storage/async-storage'
import * as Notifications from 'expo-notifications'
import api from '../api/client'
import { expo } from '../../app.json'

// Push messages need the Expo project id (written to app.json by `eas init`) and, on Android, the Firebase
// file google-services.json. Without them the app still shows pop-ups while it is open.
const projectId = expo.extra?.eas?.projectId

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowAlert: true, shouldPlaySound: true, shouldSetBadge: false }),
})

// Asks for permission if needed and tells the server where to send. True when this phone gets push messages.
export async function startPush() {
  if (!projectId) return false
  try {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('default', { name: 'Notifications', importance: Notifications.AndroidImportance.HIGH })
    }
    let permission = await Notifications.getPermissionsAsync()
    if (!permission.granted && permission.canAskAgain) permission = await Notifications.requestPermissionsAsync()
    if (!permission.granted) return false
    const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId })
    await api.post('user/push-token', { token })
    await AsyncStorage.setItem('push_token', token)
    return true
  } catch (err) {
    console.warn('Push messages are not available:', err.message)
    return false
  }
}

export async function stopPush() {
  const token = await AsyncStorage.getItem('push_token')
  if (!token) return
  await AsyncStorage.removeItem('push_token')
  try {
    await api.post('user/push-token/remove', { token }, { timeout: 3000 })
  } catch {
    // The server was not reached, so switch it off on the phone itself.
    await Notifications.unregisterForNotificationsAsync().catch(() => {})
  }
}

let opened = null // a tap is only answered once

// Runs when the person taps a push message, also when that tap started the app.
export function useOpenedPush(onOpen) {
  const response = Notifications.useLastNotificationResponse()
  useEffect(() => {
    const id = response?.notification.request.identifier
    if (!id || id === opened) return
    opened = id
    onOpen()
  }, [response])
}
