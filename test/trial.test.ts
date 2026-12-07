import { test } from 'node:test'
import assert from 'node:assert/strict'
import { startTrial, activeTrialEnd, effectivePlan, trialKey, TRIAL_DAYS } from '../utils/billing/trial.ts'

function memKv() {
  const m = new Map<string, string>()
  return { m, get: async (k: string) => m.get(k) ?? null, put: async (k: string, v: string) => { m.set(k, v) }, delete: async (k: string) => { m.delete(k) } } as any
}
const NOW = Date.UTC(2026, 11, 7)
const DAY = 86_400_000

test('a new account gets a 14-day trial, only once', async () => {
  const kv = memKv()
  assert.equal(TRIAL_DAYS, 14)
  assert.equal(await startTrial(kv, 'u1', NOW), NOW + 14 * DAY)
  assert.equal(await startTrial(kv, 'u1', NOW + DAY), null)
  assert.equal(kv.m.get(trialKey('u1')), String(NOW + 14 * DAY))
})

test('the trial is Pro until it ends, then the paid plan applies', async () => {
  const kv = memKv()
  await startTrial(kv, 'u1', NOW)
  assert.deepEqual(await effectivePlan('free', kv, 'u1', NOW + 13 * DAY), { plan: 'pro', trialEndsAt: NOW + 14 * DAY })
  assert.deepEqual(await effectivePlan('free', kv, 'u1', NOW + 14 * DAY), { plan: 'free', trialEndsAt: null })
  assert.deepEqual(await effectivePlan('free', kv, 'nobody', NOW), { plan: 'free', trialEndsAt: null })
})

test('a paid Pro is never reported as a trial', async () => {
  const kv = memKv()
  await startTrial(kv, 'u1', NOW)
  assert.deepEqual(await effectivePlan('pro', kv, 'u1', NOW), { plan: 'pro', trialEndsAt: null })
})

test('a broken store means no trial, never an error', async () => {
  const kv = { get: async () => { throw new Error('down') }, put: async () => { throw new Error('down') } } as any
  assert.equal(await startTrial(kv, 'u1', NOW), null)
  assert.equal(await activeTrialEnd(kv, 'u1', NOW), null)
})
