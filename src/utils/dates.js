// Dates as 'YYYY-MM-DD' text, the way the server keeps them. Made from plain numbers, so a time zone never moves the day.
export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
export const WEEKDAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su']

const two = n => String(n).padStart(2, '0')

// `month` is 0 to 11.
export const toIso = (year, month, day) => `${year}-${two(month + 1)}-${two(day)}`

export function fromIso(text) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text || '')
  return m ? { year: +m[1], month: +m[2] - 1, day: +m[3] } : null
}

// A day from today: today(1) is tomorrow.
export function today(plusDays = 0, now = new Date()) {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + plusDays)
  return toIso(d.getFullYear(), d.getMonth(), d.getDate())
}

// '1995-03-12' becomes '12 March 1995'.
export function longDate(text) {
  const d = fromIso(text)
  return d ? `${d.day} ${MONTHS[d.month]} ${d.year}` : ''
}

// The days of a month in rows of 7 from Monday; null is an empty place.
export function monthRows(year, month) {
  const empty = (new Date(year, month, 1).getDay() + 6) % 7
  const days = new Date(year, month + 1, 0).getDate()
  const cells = [...Array(empty).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)]
  while (cells.length % 7) cells.push(null)
  return Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7))
}
