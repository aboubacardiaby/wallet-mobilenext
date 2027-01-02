// The QR code a customer shows for Cash In or Cash Out holds the same digits as the page.
// Cash Out has more of them, because that code lets money out of a wallet.
export const CODE_LENGTH = { in: 6, out: 8 }
const start = type => `kalipeh:cash-${type}:`

export const cashQr = (type, code) => start(type) + code

// { type, code } of a scanned text, or null when it is another kind of code.
export function readCashQr(text) {
  const t = String(text ?? '').trim()
  for (const type of ['in', 'out']) {
    const code = t.startsWith(start(type)) ? t.slice(start(type).length) : ''
    if (/^\d+$/.test(code) && code.length === CODE_LENGTH[type]) return { type, code }
  }
  return null
}

// Long codes are easier to read out in two halves.
export const showCode = code => (code.length === 8 ? `${code.slice(0, 4)} ${code.slice(4)}` : code)
