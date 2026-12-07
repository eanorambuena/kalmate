import { test } from 'node:test'
import assert from 'node:assert/strict'
import { recordStep, readFunnel, isClientStep, metricsAuthorized, counterKey } from '../utils/metrics/funnel.ts'

function memKv() {
  const m = new Map<string, string>()
  return { m, get: async (k: string) => m.get(k) ?? null, put: async (k: string, v: string) => { m.set(k, v) }, delete: async (k: string) => { m.delete(k) } } as any
}

const NOW = Date.UTC(2026, 11, 7, 12)

test('recordStep counts per day and step', async () => {
  const kv = memKv()
  await recordStep(kv, 'pricing_view', NOW)
  await recordStep(kv, 'pricing_view', NOW)
  await recordStep(kv, 'payment_paid', NOW)
  assert.equal(kv.m.get(counterKey('2026-12-07', 'pricing_view')), '2')
  assert.equal(kv.m.get(counterKey('2026-12-07', 'payment_paid')), '1')
})

test('recordStep never throws on a broken store', async () => {
  const kv = { get: async () => { throw new Error('down') }, put: async () => {} } as any
  await recordStep(kv, 'pricing_view', NOW)
})

test('readFunnel returns ordered days and totals, clamped', async () => {
  const kv = memKv()
  await recordStep(kv, 'get_pro_click', NOW - 86_400_000)
  await recordStep(kv, 'get_pro_click', NOW)
  kv.m.set(counterKey('2026-12-07', 'pricing_view'), 'junk')
  const r = await readFunnel(kv, 2, NOW)
  assert.deepEqual(r.days.map(d => d.day), ['2026-12-06', '2026-12-07'])
  assert.equal(r.totals.get_pro_click, 2)
  assert.equal(r.totals.pricing_view, 0)
  assert.equal((await readFunnel(kv, 999, NOW)).days.length, 90)
  assert.equal((await readFunnel(kv, 0, NOW)).days.length, 1)
})

test('only client steps are accepted from browsers', () => {
  assert.ok(isClientStep('pricing_view'))
  assert.ok(!isClientStep('payment_paid'))
  assert.ok(!isClientStep(42))
})

test('metricsAuthorized needs a long token and a matching bearer', () => {
  const t = 'x'.repeat(32)
  assert.ok(metricsAuthorized(`Bearer ${t}`, t))
  assert.ok(!metricsAuthorized(`Bearer ${t}y`, t))
  assert.ok(!metricsAuthorized(t, t))
  assert.ok(!metricsAuthorized('Bearer short', 'short'))
  assert.ok(!metricsAuthorized(`Bearer ${t}`, undefined))
})
