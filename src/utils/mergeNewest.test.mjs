import test from 'node:test'
import assert from 'node:assert/strict'
import { mergeNewest } from './mergeNewest.js'

test('new ones come on top, changed ones are replaced, older pages stay', () => {
  const loaded = [{ id: 2, status: 'pending' }, { id: 1, status: 'completed' }]
  assert.deepEqual(
    mergeNewest(loaded, [{ id: 3, status: 'pending' }, { id: 2, status: 'cancelled' }]),
    [{ id: 3, status: 'pending' }, { id: 2, status: 'cancelled' }, { id: 1, status: 'completed' }],
  )
})
