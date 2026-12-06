import { test } from 'node:test'
import assert from 'node:assert/strict'
import { layoutPlan, lockedTypes, LAYOUT_COLUMN_GAP } from '../utils/pipeline/layout.ts'

const overlaps = (a: any, b: any, h: number) => a.x === b.x && Math.abs(a.y - b.y) < h

test('layoutPlan puts downstream nodes in later columns', () => {
  const p = layoutPlan(3, [{ source: 0, target: 1 }, { source: 1, target: 2 }], () => 100)
  assert.equal(p[1]!.x - p[0]!.x, LAYOUT_COLUMN_GAP)
  assert.equal(p[2]!.x - p[1]!.x, LAYOUT_COLUMN_GAP)
})

test('layoutPlan stacks nodes in a column without overlap', () => {
  const h = [300, 200, 360, 150]
  const p = layoutPlan(4, [{ source: 0, target: 2 }, { source: 1, target: 2 }, { source: 0, target: 3 }], i => h[i]!)
  for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) {
    const [a, b] = p[i]!.y < p[j]!.y ? [i, j] : [j, i]
    assert.ok(!overlaps(p[a], p[b], h[a]!), `nodes ${i} and ${j} overlap`)
  }
})

test('layoutPlan terminates on cycles and ignores bad edges', () => {
  const p = layoutPlan(2, [{ source: 0, target: 1 }, { source: 1, target: 0 }, { source: 5, target: 0 }], () => 100)
  assert.equal(p.length, 2)
})

test('lockedTypes lists Pro types once', () => {
  assert.deepEqual(lockedTypes(['quote', 'sma', 'sma', 'rsi'], t => t !== 'quote'), ['sma', 'rsi'])
})
