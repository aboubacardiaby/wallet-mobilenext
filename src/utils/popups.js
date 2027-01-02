import AsyncStorage from '@react-native-async-storage/async-storage'
import { startPush, stopPush } from './push'

// Pop-ups are on for every activity until the person turns them off on this phone.
// `push` is true when the phone itself shows them, so the app does not show them a second time.
export const popups = { on: true, push: false }

export async function startPopups() {
  popups.on = (await AsyncStorage.getItem('popups')) !== 'off'
  popups.push = popups.on && await startPush()
}

export async function setPopups(on) {
  popups.on = on
  await AsyncStorage.setItem('popups', on ? 'on' : 'off')
  if (on) popups.push = await startPush()
  else {
    popups.push = false
    await stopPush()
  }
}
