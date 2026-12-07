// Free Pro trial: every new account gets 14 days of Pro, no card needed. Kept apart from the paid plan
// (KV key per account), so billing never downgrades or upgrades it and a trial user can still check out.
import type { KvLike } from '../auth/kv.ts'
import type { PlanId } from './plans.ts'

export const TRIAL_DAYS = 14
const DAY_MS = 86_400_000

export function trialKey(userId: string): string {
  return `trial:${userId}`
}

/** Starts the trial once per account. Never throws: a failed write only means no trial. */
export async function startTrial(kv: KvLike, userId: string, now: number = Date.now()): Promise<number | null> {
  try {
    if (await kv.get(trialKey(userId))) return null
    const endsAt = now + TRIAL_DAYS * DAY_MS
    // Kept a day past the end so the expired state reads the same, then KV drops it.
    await kv.put(trialKey(userId), String(endsAt), { expirationTtl: (TRIAL_DAYS + 1) * 86_400 })
    return endsAt
  } catch {
    return null
  }
}

/** End of an active trial (ms), or null when there is none or it ended. */
export async function activeTrialEnd(kv: KvLike, userId: string, now: number = Date.now()): Promise<number | null> {
  try {
    const endsAt = Number.parseInt((await kv.get(trialKey(userId))) ?? '', 10)
    return Number.isFinite(endsAt) && endsAt > now ? endsAt : null
  } catch {
    return null
  }
}

/** The plan to serve: the paid plan, or Pro while a trial runs. `trialEndsAt` is set only for a trial Pro. */
export async function effectivePlan(paid: PlanId, kv: KvLike, userId: string, now: number = Date.now()): Promise<{ plan: PlanId; trialEndsAt: number | null }> {
  if (paid === 'pro') return { plan: 'pro', trialEndsAt: null }
  const trialEndsAt = await activeTrialEnd(kv, userId, now)
  return trialEndsAt ? { plan: 'pro', trialEndsAt } : { plan: paid, trialEndsAt: null }
}
