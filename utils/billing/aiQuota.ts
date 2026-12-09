/**
 * Daily AI-generation quota. One counter per caller (`user:<id>` or `ip:<address>`) per UTC day,
 * stored in KV under `aiq:<YYYY-MM-DD>:<caller>` and expiring after the day ends.
 *
 * KV has no atomic increment, so two requests racing on the same counter can both pass and the count
 * can end up one or two over the limit. That is acceptable for a fair-use quota; the per-minute
 * limiter in the route still brakes bursts.
 */
import { limitsFor, type PlanId } from './plans.ts'
import type { KvLike } from '../auth/kv.ts'

export interface AiQuotaResult {
  allowed: boolean
  limit: number
  /** Generations counted today, including this one when allowed. */
  used: number
  /** Seconds until the next UTC midnight, when the counter resets. */
  resetSeconds: number
}

/** `YYYY-MM-DD` of the UTC day that contains `now`. */
export function utcDay(now: number): string {
  return new Date(now).toISOString().slice(0, 10)
}

/** Whole seconds from `now` to the next UTC midnight (at least 1). */
export function secondsUntilUtcMidnight(now: number): number {
  const d = new Date(now)
  const next = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1)
  return Math.max(1, Math.ceil((next - now) / 1000))
}

export function aiQuotaKey(caller: string, now: number): string {
  return `aiq:${utcDay(now)}:${caller}`
}

/** Counts one generation for `caller` if the plan's daily limit allows it. Refusals are not counted. */
export async function consumeAiQuota(kv: KvLike, caller: string, plan: PlanId, now: number = Date.now()): Promise<AiQuotaResult> {
  const limit = limitsFor(plan).aiPerDay
  const resetSeconds = secondsUntilUtcMidnight(now)
  const key = aiQuotaKey(caller, now)
  const stored = Number.parseInt((await kv.get(key)) ?? '0', 10)
  const used = Number.isFinite(stored) && stored > 0 ? stored : 0
  if (used >= limit) return { allowed: false, limit, used, resetSeconds }
  // KV needs a TTL of at least 60 s; keep the key a little past midnight so it cannot vanish early.
  await kv.put(key, String(used + 1), { expirationTtl: Math.max(60, resetSeconds + 60) })
  return { allowed: true, limit, used: used + 1, resetSeconds }
}
