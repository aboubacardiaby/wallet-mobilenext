import { typeAt } from './cursor.js'

// Phone numbers on the sign-in page: how they look while typing and when they are complete.

// How many digits follow the country code. Countries not listed accept any sensible length.
const LENGTHS = {
  GM: [7], SN: [9], CI: [10], ML: [8], GN: [9], BF: [8], NE: [8], TG: [8], BJ: [8, 10], CM: [9], MR: [8],
  GW: [7, 9], NG: [10], GH: [9], MA: [9], KE: [9], ZA: [9], EG: [10], ET: [9], CD: [9],
  US: [10], CA: [10], FR: [9], GB: [10], ES: [9], PT: [9], CH: [9], BE: [8, 9], IT: [9, 10],
}
// In these countries a full number can really start with 0.
const KEEPS_ZERO = ['CI', 'BJ', 'IT']
const MAX_DIGITS = 12

export const onlyDigits = (text) => String(text).replace(/\D/g, '')

// Groups of three, without a single digit left over at the end: 210 5505, 770 000 000.
export function groupDigits(text) {
  const digits = onlyDigits(text).slice(0, MAX_DIGITS)
  const groups = digits.match(/\d{1,3}/g) || []
  if (groups.length > 1 && groups[groups.length - 1].length === 1) {
    const last = groups.pop()
    groups[groups.length - 1] += last
  }
  return groups.join(' ')
}

// Returns what is wrong with the number, or '' when it is valid.
export function phoneError(text, country) {
  const digits = onlyDigits(text)
  if (!digits) return 'Enter your phone number'
  if (digits.startsWith('0') && !KEEPS_ZERO.includes(country.code)) return 'Leave out the 0 at the start'
  const lengths = LENGTHS[country.code] || [6, 7, 8, 9, 10, 11, 12]
  if (lengths.includes(digits.length)) return ''
  if (LENGTHS[country.code]) return `A number in ${country.name} has ${lengths.join(' or ')} digits`
  return 'This number is not complete'
}

// A key of the number pad, pressed with `after` digits behind the cursor.
export function pressPhoneKey(text, key, after = 0) {
  const digits = onlyDigits(text)
  if (key === '.' || (key !== 'back' && digits.length >= MAX_DIGITS)) return groupDigits(digits)
  return groupDigits(typeAt(digits, key, after))
}

// What to say as soon as people type their own number where someone else's belongs, or ''.
export function ownNumber(phone, mine) {
  const digits = onlyDigits(phone || '')
  return digits && digits === onlyDigits(mine || '') ? 'This is your own number' : ''
}

// The part after the country code, as it is shown in the field. A number that belongs to
// another country, or was saved without a code, is shown as it is.
export function localPart(full, country) {
  return full.startsWith(country.dial) ? groupDigits(full.slice(country.dial.length)) : full
}

// What is typed or pasted in the field becomes a full number with the country code.
export function fullPhone(text, country) {
  const digits = onlyDigits(text)
  if (text.trim().startsWith('+')) return `+${digits}`
  return digits ? country.dial + digits.slice(0, MAX_DIGITS) : ''
}

// Countries that share their code with a smaller one.
const MAIN = ['US', 'RU']

// The country a full number belongs to. The longest code wins: +1 and +1868 both fit +1868….
export function countryOfPhone(full, countries) {
  return countries
    .filter(c => full.startsWith(c.dial))
    .sort((a, b) => b.dial.length - a.dial.length || MAIN.includes(b.code) - MAIN.includes(a.code))[0]
}
