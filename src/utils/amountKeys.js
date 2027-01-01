// What the amount becomes after a tap on the number pad. Money has at most two decimals.
const MAX_DIGITS = 9

export function pressKey(amount, key) {
  if (key === 'back') return amount.slice(0, -1)
  if (key === '.') return amount.includes('.') ? amount : `${amount || '0'}.`
  const [whole, cents] = amount.split('.')
  if (cents != null) return cents.length < 2 ? amount + key : amount
  if (whole === '0') return key
  return whole.length < MAX_DIGITS ? amount + key : amount
}
