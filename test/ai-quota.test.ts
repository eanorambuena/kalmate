import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { memoryKv } from '../utils/auth/kv.ts'
import { aiQuotaKey, consumeAiQuota, secondsUntilUtcMidnight, utcDay } from '../utils/billing/aiQuota.ts'
import { PLAN_LIMITS, canSaveAnother, limitsFor } from '../utils/billing/plans.ts'
import { pipelineErrorStatus } from '../server/utils/pipelineStatus.ts'
import { ENGINE_ERRORS } from '../utils/pipeline/errors.ts'
import en from '../i18n/locales/en/engine.ts'
import es from '../i18n/locales/es/engine.ts'

const root = fileURLToPath(new URL('..', import.meta.url))
const NOON = Date.UTC(2026, 11, 9, 12, 0, 0)

describe('plan limits', () => {
  it('Free: 5 AI generations a day and 3 saved pipelines; Pro: 100 a day and no saved limit', () => {
    assert.deepEqual(PLAN_LIMITS.free, { aiPerDay: 5, savedPipelines: 3 })
    assert.deepEqual(PLAN_LIMITS.pro, { aiPerDay: 100, savedPipelines: null })
    assert.equal(limitsFor('nope' as any), PLAN_LIMITS.free)
  })

  it('canSaveAnother caps Free at 3 and never caps Pro', () => {
    assert.equal(canSaveAnother('free', 2), true)
    assert.equal(canSaveAnother('free', 3), false)
    assert.equal(canSaveAnother('pro', 10_000), true)
  })
})

describe('UTC day helpers', () => {
  it('keys the counter by caller and UTC day', () => {
    assert.equal(utcDay(NOON), '2026-12-09')
    assert.equal(aiQuotaKey('ip:1.2.3.4', NOON), 'aiq:2026-12-09:ip:1.2.3.4')
    // 23:30 in UTC-5 is already the next UTC day.
    assert.equal(utcDay(Date.UTC(2026, 11, 10, 4, 30)), '2026-12-10')
  })

  it('Retry-After runs to the next UTC midnight', () => {
    assert.equal(secondsUntilUtcMidnight(NOON), 12 * 3600)
    assert.equal(secondsUntilUtcMidnight(Date.UTC(2026, 11, 9, 23, 59, 59, 500)), 1)
  })
})

describe('consumeAiQuota', () => {
  it('a Free caller gets 5 generations, then a refusal until UTC midnight', async () => {
    const kv = memoryKv(() => NOON)
    for (let i = 1; i <= 5; i++) {
      const r = await consumeAiQuota(kv, 'user:a', 'free', NOON)
      assert.equal(r.allowed, true)
      assert.equal(r.used, i)
    }
    const refused = await consumeAiQuota(kv, 'user:a', 'free', NOON)
    assert.deepEqual(refused, { allowed: false, limit: 5, used: 5, resetSeconds: 12 * 3600 })
    // Refusals are not counted.
    assert.equal(await kv.get(aiQuotaKey('user:a', NOON)), '5')
  })

  it('a Pro caller gets 100 a day', async () => {
    const kv = memoryKv(() => NOON)
    for (let i = 0; i < 100; i++) assert.equal((await consumeAiQuota(kv, 'user:p', 'pro', NOON)).allowed, true)
    assert.equal((await consumeAiQuota(kv, 'user:p', 'pro', NOON)).allowed, false)
  })

  it('counters are per caller and reset on the next UTC day', async () => {
    let now = NOON
    const kv = memoryKv(() => now)
    for (let i = 0; i < 5; i++) await consumeAiQuota(kv, 'ip:1.1.1.1', 'free', now)
    assert.equal((await consumeAiQuota(kv, 'ip:1.1.1.1', 'free', now)).allowed, false)
    assert.equal((await consumeAiQuota(kv, 'ip:2.2.2.2', 'free', now)).allowed, true)
    now = Date.UTC(2026, 11, 10, 0, 0, 1)
    assert.equal((await consumeAiQuota(kv, 'ip:1.1.1.1', 'free', now)).allowed, true)
  })

  it('a corrupt stored count is treated as zero', async () => {
    const kv = memoryKv(() => NOON)
    await kv.put(aiQuotaKey('user:x', NOON), 'garbage')
    assert.equal((await consumeAiQuota(kv, 'user:x', 'free', NOON)).used, 1)
  })
})

describe('aiQuotaReached error', () => {
  it('is a 429 with English and Spanish text', () => {
    assert.equal(pipelineErrorStatus('aiQuotaReached'), 429)
    assert.ok(ENGINE_ERRORS.aiQuotaReached.includes('{limit}'))
    assert.ok((en as any).aiQuotaReached.includes('{limit}'))
    assert.ok((es as any).aiQuotaReached.includes('{limit}'))
  })

  it('the generate route checks the quota from the session plan before calling the AI, and sends Retry-After', () => {
    const src = readFileSync(`${root}server/api/generate-pipeline.post.ts`, 'utf8')
    const quotaAt = src.indexOf('consumeAiQuota(')
    assert.ok(quotaAt > 0)
    assert.ok(src.indexOf('sessionPlan(') < quotaAt)
    assert.ok(quotaAt < src.indexOf('generateWithLLM(query'))
    assert.match(src, /Retry-After', quota\.resetSeconds/)
    assert.match(src, /'aiQuotaReached'/)
    // The per-minute limiter stays.
    assert.match(src, /aiRateLimitedWait/)
  })
})
