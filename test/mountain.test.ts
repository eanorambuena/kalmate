import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { bigMoves, dailyMoves, stdDev, tremorLevel, tremorOf } from '../utils/tremor.ts'
import { buildMountain, SIZE } from '../utils/mountain.ts'

/** 30 closes that move 1% up and down, then one last move of `last` percent. */
const zigzag = (last: number) => {
  const closes = [100]
  for (let i = 0; i < 29; i++) closes.push(closes[i]! * (i % 2 ? 0.99 : 1.01))
  return [...closes, closes[29]! * (1 + last / 100)]
}

describe('tremor', () => {
  it('daily moves are percent changes between closes', () => {
    assert.deepEqual(dailyMoves([100, 110, 99]).map(v => Math.round(v)), [10, -10])
    assert.equal(stdDev([1]), 0)
    assert.equal(stdDev([1, 3]), Math.SQRT2)
  })

  it('compares the last move with the month before it, not with itself', () => {
    const t = tremorOf(zigzag(-3))!
    assert.ok(Math.abs(t.move + 3) < 1e-9)
    assert.ok(t.usual > 0.9 && t.usual < 1.1)
    assert.equal(t.level, 'strong')
    assert.equal(tremorOf(zigzag(0.1))!.level, 'quiet')
    assert.equal(tremorOf(zigzag(1))!.level, 'normal')
  })

  it('uses the live move when the closes are older than the quote', () => {
    const t = tremorOf(zigzag(0.1), -4)!
    assert.equal(t.move, -4)
    assert.equal(t.level, 'strong')
    assert.equal(tremorOf(zigzag(0.1), null)!.level, 'quiet')
  })

  it('has no answer without enough history or with a flat price', () => {
    assert.equal(tremorOf([100, 101, 102]), null)
    assert.equal(tremorOf(Array(40).fill(100)), null)
    assert.equal(tremorOf(null), null)
  })

  it('levels split at 0.5, 1.5 and 2.5 times the usual move', () => {
    assert.deepEqual([0.49, 0.5, 1.49, 1.5, 2.49, 2.5].map(tremorLevel), ['quiet', 'normal', 'normal', 'moving', 'moving', 'strong'])
  })

  it('counts the days that moved more than twice the usual', () => {
    const b = bigMoves(zigzag(-8))
    assert.equal(b.count, 1)
    assert.equal(b.days, 30)
    assert.equal(b.worstIndex, 29)
    assert.equal(Math.round(b.worst), -8)
  })
})

describe('mountain geometry', () => {
  const prices = zigzag(2)
  const trend = prices.map(() => 100)

  it('draws one strata per layer and one point per close, inside the box', () => {
    const m = buildMountain({ prices, trend })!
    assert.equal(m.strata.length, 5)
    assert.equal(m.points.length, prices.length)
    for (const p of m.points) assert.ok(p.x >= 0 && p.x <= 1 && p.y >= 0 && p.y <= 1)
    const numbers = [...m.strata.map(s => s.path), m.price, m.ridge, m.tremor.line].join(' ').match(/-?[\d.]+/g)!.map(Number)
    assert.ok(numbers.every(v => v >= 0 && v <= SIZE))
  })

  it('higher prices sit higher and deeper strata are flatter', () => {
    const rising = Array.from({ length: 20 }, (_, i) => 100 + i)
    const m = buildMountain({ prices: rising, trend: rising })!
    assert.ok(m.points[19]!.y < m.points[0]!.y)
    const heightOf = (path: string) => {
      const ys = [...path.matchAll(/[ML][\d.]+ ([\d.]+)/g)].map(x => Number(x[1]))
      return Math.max(...ys) - Math.min(...ys)
    }
    const heights = m.strata.map(s => heightOf(s.path))
    for (let i = 1; i < heights.length; i++) assert.ok(heights[i]! < heights[i - 1]!)
  })

  it('leaves room for the forecast and keeps its band in view', () => {
    const forecast = { predicted: [101, 102], lower: [90, 80], upper: [110, 125] }
    const m = buildMountain({ prices, trend, forecast })!
    assert.ok(m.forecast)
    assert.ok(m.points.at(-1)!.x < 1)
    assert.ok(m.tremor.band.width < SIZE)
  })

  it('keeps an alert level in view', () => {
    const m = buildMountain({ prices, trend, level: 150 })!
    assert.ok(m.levelY! >= 0 && m.levelY! < m.points[0]!.y * SIZE)
  })

  it('handles a flat price and refuses series it cannot draw', () => {
    assert.ok(buildMountain({ prices: [5, 5, 5], trend: [5, 5, 5] }))
    assert.equal(buildMountain({ prices: [5], trend: [5] }), null)
    assert.equal(buildMountain({ prices: [5, 6], trend: [5] }), null)
  })
})
