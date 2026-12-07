// Upgrade funnel counters: one daily count per step, stored in KV. Aggregate only: no user id, IP,
// email or other personal data is ever written. Counts are approximate (KV has no atomic increment),
// which is fine for spotting where visitors drop off.
import type { KvLike } from '../auth/kv.ts'

/** Steps a browser may report. Server-only steps are not accepted from clients. */
export const CLIENT_STEPS = ['pricing_view', 'get_pro_click', 'pro_modal_view'] as const
/** Steps only the server records (they follow a real checkout or a verified webhook). */
export const SERVER_STEPS = ['checkout_started', 'payment_paid', 'payment_failed', 'subscription_canceled'] as const

export type ClientStep = typeof CLIENT_STEPS[number]
export type FunnelStep = ClientStep | typeof SERVER_STEPS[number]
export const ALL_STEPS: readonly FunnelStep[] = [...CLIENT_STEPS, ...SERVER_STEPS]

/** Counters expire after about 13 months. */
const TTL_SECONDS = 400 * 24 * 60 * 60
export const MAX_DAYS = 90

export function isClientStep(value: unknown): value is ClientStep {
  return typeof value === 'string' && (CLIENT_STEPS as readonly string[]).includes(value)
}

/** UTC day as YYYY-MM-DD. */
export function dayOf(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10)
}

export function counterKey(day: string, step: FunnelStep): string {
  return `metrics:funnel:${day}:${step}`
}

/** Adds one to today's count for `step`. Never throws: metrics must not break a request. */
export async function recordStep(kv: KvLike, step: FunnelStep, now: number = Date.now()): Promise<void> {
  try {
    const key = counterKey(dayOf(now), step)
    const current = Number.parseInt((await kv.get(key)) ?? '0', 10)
    const next = (Number.isFinite(current) && current >= 0 ? current : 0) + 1
    await kv.put(key, String(next), { expirationTtl: TTL_SECONDS })
  } catch {
    // Ignored on purpose.
  }
}

export interface FunnelDay { day: string; counts: Record<FunnelStep, number> }

/** Daily counts for the last `days` days (oldest first, today included), plus totals. */
export async function readFunnel(kv: KvLike, days: number, now: number = Date.now()) {
  const n = Math.min(Math.max(Math.trunc(days) || 1, 1), MAX_DAYS)
  const out: FunnelDay[] = []
  const totals = Object.fromEntries(ALL_STEPS.map(s => [s, 0])) as Record<FunnelStep, number>
  for (let i = n - 1; i >= 0; i--) {
    const day = dayOf(now - i * 86_400_000)
    const values = await Promise.all(ALL_STEPS.map(s => kv.get(counterKey(day, s))))
    const counts = {} as Record<FunnelStep, number>
    ALL_STEPS.forEach((s, j) => {
      const v = Number.parseInt(values[j] ?? '0', 10)
      counts[s] = Number.isFinite(v) && v > 0 ? v : 0
      totals[s] += counts[s]
    })
    out.push({ day, counts })
  }
  return { days: out, totals }
}

/** Constant-time string compare for the metrics token. */
export function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}

/** True when the Authorization header carries the configured token. No token configured: always false. */
export function metricsAuthorized(header: string | undefined | null, token: string | undefined | null): boolean {
  if (!token || token.length < 16 || !header) return false
  const m = /^Bearer\s+(.+)$/i.exec(header.trim())
  return !!m && safeEqual(m[1]!, token)
}
