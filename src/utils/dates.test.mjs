import test from 'node:test'
import assert from 'node:assert/strict'
import { fromIso, longDate, monthRows, toIso, today } from './dates.js'

test('dates go to the server as YYYY-MM-DD and back', () => {
  assert.equal(toIso(1995, 2, 7), '1995-03-07')
  assert.deepEqual(fromIso('1995-03-07'), { year: 1995, month: 2, day: 7 })
  assert.equal(longDate('1995-03-07'), '7 March 1995')
  assert.equal(longDate(''), '')
  assert.equal(fromIso('7/3/1995'), null)
})

test('tomorrow can be in the next year', () => {
  assert.equal(today(1, new Date(2026, 11, 31, 23, 59)), '2027-01-01')
  assert.equal(today(0, new Date(2026, 11, 31, 0, 1)), '2026-12-31')
})

test('a month starts under the right weekday and has all its days', () => {
  assert.deepEqual(monthRows(2027, 0)[0], [null, null, null, null, 1, 2, 3]) // 1 January 2027 is a Friday
  assert.equal(monthRows(2028, 1).flat().filter(Boolean).length, 29) // leap year
  assert.equal(monthRows(2027, 1).length, 4) // starts on a Monday, exactly four weeks
  assert.ok(monthRows(2026, 7).every(row => row.length === 7))
})
