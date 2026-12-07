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

/** The default: attempts per IP per window. */
export const AUTH_RATE_LIMIT_DEFAULT = 10

/**
 * The attempt limit for the auth routes. A raised AUTH_RATE_LIMIT_MAX applies only outside production
 * and only when BILLING_ENV is `test` or `dev` (the e2e server sets both). Every other case keeps the default.
 */
export function authRateLimitMax(env: Record<string, string | undefined> | undefined): number {
  if (!env) return AUTH_RATE_LIMIT_DEFAULT
  if (env.NODE_ENV === 'production') return AUTH_RATE_LIMIT_DEFAULT
  if (env.BILLING_ENV !== 'test' && env.BILLING_ENV !== 'dev') return AUTH_RATE_LIMIT_DEFAULT
  const n = Number(env.AUTH_RATE_LIMIT_MAX)
  return Number.isInteger(n) && n > 0 ? n : AUTH_RATE_LIMIT_DEFAULT
}

function processEnv(): Record<string, string | undefined> | undefined {
  return (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env
}

/** Shared by the auth routes: 10 attempts per IP every 15 minutes, raised only as authRateLimitMax allows. */
export const authAttempts = createRateLimiter({ max: authRateLimitMax(processEnv()), windowMs: 15 * 60 * 1000 })
