import test from 'node:test'
import assert from 'node:assert/strict'
import { cashInQr, readCashInQr } from './cashCode.js'

test('the scanned code is the code that was shown, zeros included', () => {
  assert.equal(readCashInQr(cashInQr('004217')), '004217')
  assert.equal(readCashInQr(` ${cashInQr('482913')}\n`), '482913')
})

test('other QR codes are not a cash in', () => {
  for (const text of ['', null, '482913', '{"phone_number":"+2207000001","amount":25}', cashInQr('12345'), cashInQr('1234567')]) {
    assert.equal(readCashInQr(text), null)
  }
})
