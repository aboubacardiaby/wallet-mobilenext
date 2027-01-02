import test from 'node:test'
import assert from 'node:assert/strict'
import { countAfter, cursorIndex, keyBetween, typeAt } from './cursor.js'
import { pressKey } from './amountKeys.js'

test('the cursor keeps its place while the spaces move', () => {
  assert.equal(cursorIndex('700 0002', 0), 8)
  assert.equal(cursorIndex('700 0002', 4), 3)
  assert.equal(cursorIndex('700 0002', 5), 2)
  assert.equal(cursorIndex('700 0002', 99), 0)
  assert.equal(countAfter('700 0002', 3), 4)
  assert.equal(countAfter('700 0002', 4), 4)
})

test('typing and deleting happen at the cursor', () => {
  assert.equal(typeAt('7002', '1', 1), '70012')
  assert.equal(typeAt('7002', 'back', 1), '702')
  assert.equal(typeAt('7002', 'back', 4), '7002')
})

test('an amount is corrected in the middle', () => {
  assert.equal(pressKey('1250', '9', 2), '12950')
  assert.equal(pressKey('1250', 'back', 2), '150')
  assert.equal(pressKey('1250', '.', 2), '12.50')
  assert.equal(pressKey('1250', '.', 3), '1250')
  assert.equal(pressKey('12.50', '3', 1), '12.50')
  assert.equal(pressKey('12.50', '3', 3), '123.50')
  assert.equal(pressKey('50', '.', 2), '0.50')
  assert.equal(pressKey('123456789', '1', 3), '123456789')
})

test('the first digit can be replaced', () => {
  assert.equal(pressKey('1005', 'back', 3), '005')
  assert.equal(pressKey('005', '2', 3), '2005')
  assert.equal(pressKey('125', '0', 3), '125')
  assert.equal(pressKey('5.50', 'back', 3), '0.50')
  assert.equal(pressKey('0.50', '7', 3), '7.50')
})

test('a real keyboard gives one key, a paste does not', () => {
  assert.equal(keyBetween('125', '1235'), '3')
  assert.equal(keyBetween('125', '15'), 'back')
  assert.equal(keyBetween('', '7000002'), null)
  assert.equal(keyBetween('12', '345'), null)
})
