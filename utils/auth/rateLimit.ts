// Fixed-window limiter for login and register. Each isolate keeps its own counts, so on Cloudflare
// the limit is per isolate, not global: a best-effort brake on guessing, not a hard quota.

export interface RateLimitResult {
  allowed: boolean
  retryAfterSeconds: number
}

export function createRateLimiter(options: { max: number; windowMs: number; now?: () => number }) {
  const now = options.now ?? Date.now
  const windows = new Map<string, { start: number; count: number }>()

  return {
    hit(key: string): RateLimitResult {
      const t = now()
      const current = windows.get(key)
      if (!current || t - current.start >= options.windowMs) {
        windows.set(key, { start: t, count: 1 })
        if (windows.size > 10_000) sweep(t)
        return { allowed: true, retryAfterSeconds: 0 }
      }
      current.count++
      if (current.count > options.max) {
        const retry = Math.ceil((current.start + options.windowMs - t) / 1000)
        return { allowed: false, retryAfterSeconds: Math.max(1, retry) }
      }
      return { allowed: true, retryAfterSeconds: 0 }
    },
  }

  function sweep(t: number) {
    for (const [key, w] of windows) {
      if (t - w.start >= options.windowMs) windows.delete(key)
    }
  }
}

/**
 * Attempts per IP per window. Production uses 10. The e2e server sets AUTH_RATE_LIMIT_MAX, because the
 * suite signs in many accounts from one address; nothing in production sets it.
 */
function configuredMax(): number {
  const raw = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env?.AUTH_RATE_LIMIT_MAX
  const n = Number(raw)
  return Number.isInteger(n) && n > 0 ? n : 10
}

/** Shared by the auth routes: 10 attempts per IP every 15 minutes (see configuredMax). */
export const authAttempts = createRateLimiter({ max: configuredMax(), windowMs: 15 * 60 * 1000 })
