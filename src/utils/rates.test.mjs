import test from 'node:test'
import assert from 'node:assert/strict'
import { countryInSearch, formatRate, listCurrencies, pickCurrency, rateBetween } from './rates.js'

test('every pair is worked out from one list', () => {
  const rates = { XOF: 1, GMD: 0.125, EUR: 0.0015 }
  assert.equal(rateBetween(rates, 'GMD', 'XOF'), 8)
  assert.equal(rateBetween(rates, 'GMD', 'GMD'), 1)
  assert.equal(rateBetween(rates, 'GMD', 'KPW'), null)
  assert.equal(rateBetween(null, 'GMD', 'EUR'), null)
})

test('small rates keep digits that mean something', () => {
  assert.equal(formatRate(0.012629), '0.01263')
  assert.equal(formatRate(0.0000391234), '0.00003912')
  assert.equal(formatRate(79.18123), '79.1812')
  assert.equal(formatRate(12345.678), '12,345.68')
  assert.equal(formatRate(null), '—')
})

test('one entry per currency, popular first, with its own flag', () => {
  const list = listCurrencies([
    { code: 'EC', name: 'Ecuador', currency: 'USD', flag: 'ec' },
    { code: 'US', name: 'United States', currency: 'USD', flag: 'us' },
    { code: 'GM', name: 'Gambia', currency: 'GMD', flag: 'gm' },
    { code: 'KP', name: 'North Korea', currency: 'KPW', flag: 'kp' },
  ], { USD: 'US Dollar', GMD: 'Gambian Dalasi' }, ['USD'])
  assert.deepEqual(list.map(c => [c.code, c.flag]), [['USD', 'us'], ['GMD', 'gm']])
  assert.deepEqual(list[1].countries, ['Gambia'])
})

test('picking the currency of the other box never leaves the same one twice', () => {
  assert.deepEqual(pickCurrency('USD', 'GMD', 'EUR', 'GMD'), { current: 'USD', other: 'EUR' })
  assert.deepEqual(pickCurrency('EUR', 'GMD', 'EUR', 'GMD'), { current: 'EUR', other: 'GMD' })
  assert.deepEqual(pickCurrency('EUR', 'USD', 'EUR', 'GMD'), { current: 'EUR', other: 'GMD' })
  assert.deepEqual(pickCurrency('GMD', 'EUR', 'GMD', 'GMD'), { current: 'GMD', other: 'EUR' })
})

test('typing a country finds its currency', () => {
  const xof = { countries: ['Senegal', "Côte d'Ivoire", 'Niger'] }
  assert.equal(countryInSearch(xof, 'sene'), 'Senegal')
  assert.equal(countryInSearch(xof, 'cote'), "Côte d'Ivoire")
  assert.equal(countryInSearch(xof, 'nigeria'), '')
  assert.equal(countryInSearch(xof, ''), '')
})
