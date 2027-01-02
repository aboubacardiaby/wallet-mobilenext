// Run with: node --test src/utils/phone.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { countryOfPhone, fullPhone, groupDigits, localPart, onlyDigits, ownNumber, phoneError, pressPhoneKey } from './phone.js'

const gambia = { code: 'GM', name: 'Gambia' }

test('groups digits evenly while typing', () => {
  assert.equal(groupDigits(''), '')
  assert.equal(groupDigits('123'), '123')
  assert.equal(groupDigits('1234'), '1234')
  assert.equal(groupDigits('1234567'), '123 4567')
  assert.equal(groupDigits('770000000'), '770 000 000')
  assert.equal(groupDigits('5551234567'), '555 123 4567')
  assert.equal(onlyDigits('123 45-67'), '1234567')
})
test('accepts only a complete number for the country', () => {
  assert.equal(phoneError('123 4567', gambia), '')
  assert.equal(phoneError('123 456', gambia), 'A number in Gambia has 7 digits')
  assert.equal(phoneError('', gambia), 'Enter your phone number')
  assert.equal(phoneError('612345678', { code: 'FR', name: 'France' }), '')
  assert.equal(phoneError('0612345678', { code: 'FR', name: 'France' }), 'Leave out the 0 at the start')
  assert.equal(phoneError('0712345678', { code: 'CI', name: 'Ivory Coast' }), '')
  assert.equal(phoneError('123', { code: 'XX', name: 'Other' }), 'This number is not complete')
})

test('a typed or pasted number gets the country code once', () => {
  const gm = { code: 'GM', dial: '+220' }
  assert.equal(fullPhone('700 0002', gm), '+2207000002')
  assert.equal(fullPhone('+220 700 0002', gm), '+2207000002')
  assert.equal(fullPhone('', gm), '')
  assert.equal(localPart('+2207000002', gm), groupDigits('7000002'))
  assert.equal(localPart('+221770000000', gm), '+221770000000')
})

test('your own number is noticed, but only when it is complete', () => {
  assert.equal(ownNumber('+2207000002', '+220 700 0002'), 'This is your own number')
  assert.equal(ownNumber('+220700000', '+2207000002'), '')
  assert.equal(ownNumber('+2217000002', '+2207000002'), '')
  assert.equal(ownNumber('', undefined), '')
})

test('the country follows the number', () => {
  const list = [{ dial: '+1' }, { dial: '+1868' }, { dial: '+220' }]
  assert.equal(countryOfPhone('+18681234567', list).dial, '+1868')
  assert.equal(countryOfPhone('+2207000002', list).dial, '+220')
  assert.equal(countryOfPhone('7000002', list), undefined)
  assert.equal(countryOfPhone('+12025550123', [{ code: 'CA', dial: '+1' }, { code: 'US', dial: '+1' }]).code, 'US')
})

test('the number pad corrects a digit in the middle', () => {
  assert.equal(pressPhoneKey('700 0002', '5'), '700 000 25')
  assert.equal(pressPhoneKey('700 0002', 'back', 4), '700 002')
  assert.equal(pressPhoneKey('700 002', '1', 3), '700 1002')
  assert.equal(pressPhoneKey('123 456 789 012', '5', 3), '123 456 789 012')
  assert.equal(pressPhoneKey('700', '.'), '700')
})
