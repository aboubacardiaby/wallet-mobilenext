import { Alert, Share } from 'react-native'

const MESSAGE = 'Join me on Kalipeh Wallet for fast and easy money transfers! Download the app now.'

export async function inviteFriend() {
  try {
    await Share.share({ message: MESSAGE })
  } catch (err) {
    // The user closing the share sheet is not an error.
    if (err?.name === 'AbortError') return
    // Some browsers cannot share, so show the text to copy instead.
    Alert.alert('Invite friends', `Copy and send this message:\n\n${MESSAGE}`)
  }
}
