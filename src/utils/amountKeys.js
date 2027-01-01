import { typeAt } from './cursor.js'

// What the amount becomes after a tap on the number pad. Money has at most two decimals.
// `after` is how many characters stand behind the cursor.
const MAX_DIGITS = 9

export function pressKey(amount, key, after = 0) {
  // Zeros in front stay while deleting: 1005 without its 1 is 005, ready for a new first digit.
  if (key === 'back') return keepShort(typeAt(amount, key, after).replace(/^\./, '0.'))
  if (key === '.' && amount.includes('.')) return amount
  const next = typeAt(amount, key, after).replace(/^0+(?=\d)/, '').replace(/^\./, '0.')
  const [whole, cents = ''] = next.split('.')
  return whole.length > MAX_DIGITS || cents.length > 2 ? amount : next
}

// Without its point a long amount could get too many digits.
const keepShort = (amount) => (amount.includes('.') ? amount : amount.slice(0, MAX_DIGITS))
