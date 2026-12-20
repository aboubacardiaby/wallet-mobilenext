// Plain functions without React, so `npm test` can check them.

// "12,50" and "12.50" are both 12.5. Anything unclear, such as "1,000", gives 0 (invalid).
export function parseAmount(text) {
  const t = String(text ?? '').replace(/\s/g, '')
  return /^\d+([.,]\d{1,2})?$/.test(t) ? parseFloat(t.replace(',', '.')) : 0
}

// In these countries the leading 0 is part of the number, even from abroad.
const KEEPS_ZERO = ['+225', '+229', '+39']

// The API only finds accounts by full international number.
export function toInternational(phone, dial) {
  const p = String(phone ?? '').replace(/[\s\-().]/g, '')
  if (!p || p.startsWith('+')) return p
  if (p.startsWith('00')) return '+' + p.slice(2)
  const code = dial.slice(1)
  if (p.startsWith(code) && p.length >= code.length + 8) return '+' + p
  return dial + (KEEPS_ZERO.includes(dial) ? p : p.replace(/^0+/, ''))
}

// For fields without a country next to them. Gives '' when the country code is missing.
export function fullNumber(phone) {
  const p = String(phone ?? '').replace(/[\s\-().]/g, '').replace(/^00/, '+')
  return /^\+\d{7,15}$/.test(p) ? p : ''
}

export function countryOf(phone, countries) {
  return countries.filter(c => phone?.startsWith(c.dial)).sort((a, b) => b.dial.length - a.dial.length)[0]
}

// A real date written as YYYY-MM-DD: 2024-02-31 is not one.
export function isDate(text) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text ?? '')) return false
  const date = new Date(`${text}T00:00:00Z`)
  return !isNaN(date) && date.toISOString().slice(0, 10) === text
}
