import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const src = readFileSync(new URL('./transactionView.js', import.meta.url), 'utf8')
const { transactionView: view } = await import('data:text/javascript,' + encodeURIComponent(src))
const pick = ({ kind, isDebit, shownAmount, shownCurrency }) => [kind, isDebit, shownAmount, shownCurrency]
const transfer = {
  type: 'send', from_user_id: 'a', to_user_id: 'b', amount: 100, currency: 'GMD',
  extra_data: { received_amount: 98.5, recv_currency: 'GMD' },
}

test('sender sees sent, receiver sees received after the fee', () => {
  assert.deepEqual(pick(view(transfer, 'a')), ['send', true, 100, 'GMD'])
  assert.deepEqual(pick(view(transfer, 'b')), ['receive', false, 98.5, 'GMD'])
})
test('other currency and cash pickup are sent by the sender', () => {
  const abroad = { ...transfer, type: 'remittance', extra_data: { received_amount: 900, recv_currency: 'XOF' } }
  assert.deepEqual(pick(view(abroad, 'a')), ['send', true, 100, 'GMD'])
  assert.deepEqual(pick(view(abroad, 'b')), ['receive', false, 900, 'XOF'])
  assert.equal(view({ type: 'cash_pickup', from_user_id: 'a', to_user_id: null, amount: 1 }, 'a').kind, 'send')
})
test('a bank transfer is not "Received" from a person', () => {
  assert.deepEqual(pick(view({ type: 'bank_transfer', from_user_id: null, to_user_id: 'a', amount: 985, currency: 'GMD' }, 'a')), ['bank_transfer', false, 985, 'GMD'])
})
test('cash in and out keep their own labels', () => {
  assert.deepEqual(pick(view({ type: 'cash_in', from_user_id: null, to_user_id: 'a', amount: 5, currency: 'GMD' }, 'a')), ['cash_in', false, 5, 'GMD'])
  assert.deepEqual(pick(view({ type: 'cash_out', from_user_id: 'a', to_user_id: null, amount: 5, currency: 'GMD' }, 'a')), ['cash_out', true, 5, 'GMD'])
})
