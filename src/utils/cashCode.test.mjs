import test from 'node:test'
import assert from 'node:assert/strict'
import { cashQr, readCashQr, showCode } from './cashCode.js'

test('the scanned code is the code that was shown, zeros included', () => {
  assert.deepEqual(readCashQr(cashQr('in', '004217')), { type: 'in', code: '004217' })
  assert.deepEqual(readCashQr(` ${cashQr('out', '00421799')}\n`), { type: 'out', code: '00421799' })
})

test('other QR codes are not cash codes', () => {
  const others = ['', null, '482913', '{"phone_number":"+2207000001","amount":25}', cashQr('in', '12345'), cashQr('in', '12345678'), cashQr('out', '482913'), cashQr('out', '4829131x')]
  for (const text of others) assert.equal(readCashQr(text), null)
})

test('long codes are shown in two halves', () => {
  assert.equal(showCode('12345678'), '1234 5678')
  assert.equal(showCode('123456'), '123456')
})
