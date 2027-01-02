import { captureRef } from 'react-native-view-shot'
import * as Sharing from 'expo-sharing'

// Makes a picture of the view and opens the phone's own share window.
export async function shareReceipt(view) {
  const picture = await captureRef(view, { format: 'png', fileName: 'kalipeh-receipt-' })
  await Sharing.shareAsync(picture, { mimeType: 'image/png', UTI: 'public.png', dialogTitle: 'Share receipt' })
}
