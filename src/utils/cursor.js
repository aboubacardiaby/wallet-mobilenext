// Where the cursor stands in a field of the number pad: `after` is how many characters come
// behind it, so 0 is the end. Spaces do not count, because they move while a number grows.

export function cursorIndex(text, after) {
  let index = text.length
  for (let left = after; left > 0 && index > 0; index--) if (text[index - 1] !== ' ') left--
  // At a space it stands behind the digit before it.
  return after > 0 && text[index - 1] === ' ' ? index - 1 : index
}

export const countAfter = (text, index) => text.slice(index).replace(/ /g, '').length

// The text after a key was pressed at the cursor.
export function typeAt(text, key, after = 0) {
  const index = cursorIndex(text, after)
  const head = text.slice(0, index)
  return (key === 'back' ? head.slice(0, -1) : head + key) + text.slice(index)
}

// The one key that turns `from` into `to`, or null when more changed, as after a paste.
export function keyBetween(from, to) {
  if (to.length === from.length - 1) return 'back'
  if (to.length !== from.length + 1) return null
  let i = 0
  while (i < from.length && from[i] === to[i]) i++
  return from.slice(i) === to.slice(i + 1) ? to[i] : null
}
