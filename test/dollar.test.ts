import { test } from 'node:test'
import assert from 'node:assert/strict'
import { aprilChanges, dollarPosition } from '../utils/dollar.ts'

const year = Array.from({ length: 250 }, (_, i) => 900 + (i % 100))

test('places today inside the range of the year', () => {
  const p = dollarPosition(year, 999)!
  assert.equal(p.low, 900)
  assert.equal(p.high, 999)
  assert.equal(p.share, 1)
  assert.ok(p.dearerThan >= 99)
  assert.ok(p.dailyMove! > 0)
})

test('says nothing without most of a year of closes or a price', () => {
  assert.equal(dollarPosition(year.slice(0, 100), 950), null)
  assert.equal(dollarPosition(year, 0), null)
})

test('April was cheaper than March in four of the six years', () => {
  const changes = aprilChanges()
  assert.equal(changes.length, 6)
  assert.equal(changes.filter(c => c.change < 0).length, 4)
  assert.equal(changes.find(c => c.year === 2025)!.change.toFixed(1), '3.2')
})
