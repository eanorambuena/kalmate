import { test } from 'node:test'
import assert from 'node:assert/strict'
import { universeFor, marketCapFrom, SCREENER_UNIVERSES } from '../utils/screenerUniverse.ts'

test('every preset query has a curated list', () => {
  for (const q of ['stock market', 'Technology Stocks', 'dividend stocks', 'growth stocks']) assert.ok(universeFor(q)?.length)
  assert.equal(universeFor('apple'), null)
  for (const list of Object.values(SCREENER_UNIVERSES)) assert.equal(new Set(list).size, list.length)
})

test('marketCapFrom multiplies price by shares and guards missing data', () => {
  assert.equal(marketCapFrom(200, 15e9), 3e12)
  assert.equal(marketCapFrom(200, null), 0)
  assert.equal(marketCapFrom(undefined, 10), 0)
})
