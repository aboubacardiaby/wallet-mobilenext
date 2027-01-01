// Exchange rates: one list from the server, every pair is worked out from it.

// How much one unit of `from` is in `to`, or null when a currency has no rate.
export function rateBetween(rates, from, to) {
  const a = rates?.[from], b = rates?.[to]
  return a > 0 && b > 0 ? b / a : null
}

// Small values keep four digits that mean something: 0.01263, not 0.01.
export function formatRate(n) {
  if (n == null || !Number.isFinite(n)) return '—'
  if (n >= 1) return n.toLocaleString('en-US', { maximumFractionDigits: n >= 1000 ? 2 : 4 })
  return n.toLocaleString('en-US', { maximumSignificantDigits: 4 })
}

// The currencies of all countries, the most used ones first. Each has the names of its
// countries, so a search for "Gambia" finds GMD.
export function listCurrencies(countries, names, first) {
  const own = { EUR: '🇪🇺', XOF: '🌍', XAF: '🌍', XCD: '🌎', XPF: '🌏' }
  const byCode = {}
  for (const c of countries) {
    if (!names[c.currency]) continue
    const entry = byCode[c.currency] ||= { code: c.currency, name: names[c.currency], flag: own[c.currency] || c.flag, countries: '' }
    // The first two letters of a currency are its own country: USD is US.
    if (!own[c.currency] && c.currency.startsWith(c.code)) entry.flag = c.flag
    entry.countries += `${c.name} `
  }
  const place = (code) => (first.indexOf(code) + 1) || first.length + 1
  return Object.values(byCode).sort((a, b) => place(a.code) - place(b.code) || a.name.localeCompare(b.name))
}

// Picking a currency for one box of the converter. When the other box already has it, that box
// gets the currency of the account, or what this box had before if the account's was picked.
export function pickCurrency(picked, current, other, home) {
  if (picked !== other) return { current: picked, other }
  return { current: picked, other: picked === home ? current : home }
}
