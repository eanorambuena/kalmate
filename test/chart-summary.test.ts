import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { summarize, changeVsPrevious, stepIndex, indexAtOrBefore, chartHeightFor } from '../utils/chart-summary.ts'

describe('summarize', () => {
  it('returns null for an empty series', () => {
    assert.equal(summarize([]), null)
  })
  it('uses high/low when present and computes the change', () => {
    const s = summarize([
      { time: 1, value: 100, high: 105, low: 95 },
      { time: 2, value: 110, high: 112, low: 99 },
    ])!
    assert.deepEqual(s, { from: 1, to: 2, first: 100, last: 110, high: 112, low: 95, change: 10, changePct: 0.1 })
  })
  it('skips non-finite points and handles a zero start', () => {
    const s = summarize([{ time: 1, value: 0 }, { time: 2, value: NaN }, { time: 3, value: 5 }])!
    assert.equal(s.last, 5)
    assert.equal(s.changePct, null)
  })
})

describe('changeVsPrevious', () => {
  it('is null for the first point', () => assert.equal(changeVsPrevious([1, 2], 0), null))
  it('computes absolute and relative change', () => assert.deepEqual(changeVsPrevious([100, 90], 1), { abs: -10, pct: -0.1 }))
})

describe('stepIndex', () => {
  it('starts at the last point', () => assert.equal(stepIndex('ArrowLeft', null, 5), 4))
  it('moves and clamps', () => {
    assert.equal(stepIndex('ArrowLeft', 2, 5), 1)
    assert.equal(stepIndex('ArrowRight', 4, 5), 4)
    assert.equal(stepIndex('PageUp', 3, 5), 0)
    assert.equal(stepIndex('Home', 3, 5), 0)
    assert.equal(stepIndex('End', 0, 5), 4)
  })
  it('ignores other keys and empty data', () => {
    assert.equal(stepIndex('a', 1, 5), null)
    assert.equal(stepIndex('ArrowLeft', null, 0), null)
  })
})

describe('indexAtOrBefore', () => {
  it('finds the last point at or before a time', () => {
    const d = [{ time: 10 }, { time: 20 }, { time: 30 }]
    assert.equal(indexAtOrBefore(d, 25), 1)
    assert.equal(indexAtOrBefore(d, 5), -1)
    assert.equal(indexAtOrBefore(d, 30), 2)
  })
})

describe('chartHeightFor', () => {
  it('is shorter on phones', () => {
    assert.equal(chartHeightFor(375, 280, 400), 280)
    assert.equal(chartHeightFor(1280, 280, 400), 400)
  })
})
