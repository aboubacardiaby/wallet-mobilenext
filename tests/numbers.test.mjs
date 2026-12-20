import assert from 'node:assert/strict'
import { test } from 'node:test'
import { countryOf, fullNumber, isDate, parseAmount, toInternational } from '../src/utils/numbers.js'

test('amounts', () => {
  for (const [text, expected] of [
    ['12,50', 12.5], ['12.50', 12.5], ['50 000', 50000], ['50\u00a0000', 50000], ['7', 7],
    ['1,000', 0], ['1.000', 0], ['-5', 0], ['1e5', 0], ['', 0], [null, 0], ['abc', 0], ['1.2.3', 0],
  ]) assert.equal(parseAmount(text), expected, String(text))
})

test('phone numbers with a chosen country', () => {
  assert.equal(toInternational('77 123 45 67', '+221'), '+221771234567')
  assert.equal(toInternational('221771234567', '+221'), '+221771234567')
  assert.equal(toInternational('00221771234567', '+221'), '+221771234567')
  assert.equal(toInternational('+33612345678', '+221'), '+33612345678')
  assert.equal(toInternational('0612345678', '+33'), '+33612345678')
  assert.equal(toInternational('0712345678', '+225'), '+2250712345678')   // keeps the 0
  assert.equal(toInternational('', '+221'), '')
})

test('phone numbers without a country need their code', () => {
  assert.equal(fullNumber('+221 77-123 45 67'), '+221771234567')
  assert.equal(fullNumber('00221771234567'), '+221771234567')
  for (const bad of ['771234567', '+12', '', null, '+22177abc4567']) assert.equal(fullNumber(bad), '')
})

test('the country of a number', () => {
  const list = [{ dial: '+2' }, { dial: '+221' }, { dial: '+220' }]
  assert.equal(countryOf('+221771234567', list).dial, '+221')
  assert.equal(countryOf('+33612345678', list), undefined)
  assert.equal(countryOf(undefined, list), undefined)
})

test('dates', () => {
  assert.ok(isDate('1990-05-31') && isDate('2024-02-29'))
  for (const bad of ['2024-02-31', '2023-02-29', '31/05/1990', '1990-5-1', '', undefined]) assert.ok(!isDate(bad), String(bad))
})
