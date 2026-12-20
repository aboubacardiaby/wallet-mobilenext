import { Platform } from 'react-native'
import AsyncStorage from '@react-native-async-storage/async-storage'
import * as SecureStore from 'expo-secure-store'

// Login tokens and the profile: encrypted by the phone (Keychain, Keystore).
// A browser has nothing like it, so the web version uses its normal storage.
const KEYS = ['token', 'refresh_token', 'user']
const web = Platform.OS === 'web'

// Only what the screens show. The profile also holds the ID number, which must not stay on the phone.
const PROFILE = ['id', 'phone_number', 'full_name', 'email', 'user_type', 'home_currency', 'country', 'city', 'street', 'kyc_status', 'has_pin']

const write = (key, value) => web ? AsyncStorage.setItem(key, value) : SecureStore.setItemAsync(key, value)

export async function read(key) {
  if (web) return AsyncStorage.getItem(key)
  // Unreadable, for example after restoring a backup on another phone: sign in again.
  try { return await SecureStore.getItemAsync(key) } catch { return null }
}

export async function saveTokens(token, refreshToken) {
  await write('refresh_token', refreshToken || '')
  await write('token', token)
}

export function saveUser(user) {
  return write('user', JSON.stringify(Object.fromEntries(PROFILE.map(k => [k, user[k]]))))
}

export async function clearSession() {
  await Promise.all(KEYS.map(key => web ? AsyncStorage.removeItem(key) : SecureStore.deleteItemAsync(key)))
}

// Earlier versions kept these without encryption.
export function removeOldCopies() {
  return web ? Promise.resolve() : AsyncStorage.multiRemove(KEYS)
}
