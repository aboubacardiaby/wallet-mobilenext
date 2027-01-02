import { captureRef } from 'react-native-view-shot'

const NAME = 'kalipeh-receipt.png'

// Browsers that cannot share a picture save it instead.
export async function shareReceipt(view) {
  const picture = await captureRef(view, { format: 'png', result: 'data-uri' })
  const file = new File([await (await fetch(picture)).blob()], NAME, { type: 'image/png' })
  if (navigator.canShare?.({ files: [file] })) {
    try {
      return await navigator.share({ files: [file] })
    } catch (err) {
      if (err?.name === 'AbortError') return // the user closed the share window
    }
  }
  const link = document.createElement('a')
  link.href = picture
  link.download = NAME
  link.click()
}
