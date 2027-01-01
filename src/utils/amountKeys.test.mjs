// Run with: node --test src/utils/amountKeys.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { pressKey } from './amountKeys.js'

const type = (keys) => keys.reduce((amount, key) => pressKey(amount, key), '')

test('types whole amounts and cents', () => {
  assert.equal(type(['1', '0', '0']), '100')
  assert.equal(type(['1', '2', '.', '5', '0']), '12.50')
})
test('keeps the amount a valid number', () => {
  assert.equal(type(['0', '5']), '5')
  assert.equal(type(['.', '5']), '0.5')
  assert.equal(type(['1', '.', '.', '2', '3', '4']), '1.23')
  assert.equal(type(Array(12).fill('9')), '999999999')
})
test('deletes the last key and stops at empty', () => {
  assert.equal(type(['1', '.', 'back']), '1')
  assert.equal(type(['1', 'back', 'back']), '')
})
