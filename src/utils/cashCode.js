// The QR code a customer shows for Cash In holds the same 6 digits as the page.
const START = 'kalipeh:cash-in:'

export const cashInQr = code => START + code

// The 6 digits in a scanned text, or null when it is another kind of code.
export function readCashInQr(text) {
  const t = String(text ?? '').trim()
  const code = t.startsWith(START) ? t.slice(START.length) : ''
  return /^\d{6}$/.test(code) ? code : null
}
