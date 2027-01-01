// react-native-web's Alert.alert does nothing, so confirmations such as Sign Out never
// appear in a browser. This shows them in a <dialog>, using the same arguments.
import { Alert } from 'react-native'
import { colors } from '../theme/colors'

const COLORS = { destructive: colors.bad, cancel: colors.textSoft, default: colors.primary }

Alert.alert = (title, message, buttons) => {
  const list = buttons?.length ? buttons : [{ text: 'OK' }]

  const dialog = document.createElement('dialog')
  dialog.style.cssText =
    'border:0;border-radius:18px;padding:24px;width:320px;max-width:85vw;box-sizing:border-box;' +
    'font-family:system-ui,sans-serif;box-shadow:0 12px 40px rgba(0,0,0,.25)'

  const addText = (text, css) => {
    if (!text) return
    const el = document.createElement('div')
    el.textContent = String(text)
    el.style.cssText = css
    dialog.appendChild(el)
  }
  addText(title, 'font-size:17px;font-weight:700;color:' + colors.text)
  addText(message, 'font-size:14px;color:' + colors.textSoft + ';margin-top:8px;line-height:1.45;white-space:pre-wrap')

  const close = (button) => {
    dialog.close()
    dialog.remove()
    button?.onPress?.()
  }

  const row = document.createElement('div')
  row.style.cssText = 'display:flex;flex-wrap:wrap;justify-content:flex-end;gap:8px;margin-top:20px'
  list.forEach((button) => {
    const el = document.createElement('button')
    el.type = 'button'
    el.textContent = button.text || 'OK'
    el.style.cssText =
      'border:0;background:none;cursor:pointer;padding:10px 14px;font-size:15px;font-weight:700;' +
      `color:${COLORS[button.style] || COLORS.default}`
    el.onclick = () => close(button)
    row.appendChild(el)
  })
  dialog.appendChild(row)

  // Escape counts as pressing Cancel.
  dialog.addEventListener('cancel', (event) => {
    event.preventDefault()
    close(list.find((button) => button.style === 'cancel'))
  })

  document.body.appendChild(dialog)
  dialog.showModal()
}
