import test from 'node:test'
import assert from 'node:assert/strict'
import { qrPayment } from './qrPayment.js'

const COUNTRIES = [{ name: 'United States', dial: '+1' }, { name: 'Jamaica', dial: '+1876' }, { name: 'Senegal', dial: '+221' }]
const me = { phone_number: '+221770000001', home_currency: 'XOF' }
const scan = (extra = {}) => ({ recipient: { phone_number: '+221770000002', full_name: 'Awa Ndiaye' }, amount: 500, currency: 'XOF', ...extra })

test('same currency fills in the amount', () => {
  const { params, note } = qrPayment(scan(), me, COUNTRIES)
  assert.deepEqual(params, { to_phone: '+221770000002', to_name: 'Awa Ndiaye', delivery: 'wallet', country_name: 'Senegal', amount: '500' })
  assert.equal(note, undefined)
})

test('another or unknown currency is shown but never filled in', () => {
  assert.equal(qrPayment(scan({ currency: 'USD' }), me, COUNTRIES).params.amount, '')
  assert.match(qrPayment(scan({ currency: 'USD' }), me, COUNTRIES).note, /500 USD/)
  assert.equal(qrPayment(scan({ currency: undefined }), me, COUNTRIES).params.amount, '')
})

test('no amount, own code, and longest country code', () => {
  assert.equal(qrPayment(scan({ amount: 0 }), me, COUNTRIES).note, null)
  assert.ok(qrPayment({ recipient: me }, me, COUNTRIES).error)
  const jamaica = qrPayment({ recipient: { phone_number: '+18765550000' } }, me, COUNTRIES)
  assert.equal(jamaica.params.country_name, 'Jamaica')
})
