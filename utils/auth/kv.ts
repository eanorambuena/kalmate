// Key-value access for accounts, sessions and per-user data.
// Production: the KALMATE_KV binding (Cloudflare KV). Local dev and tests: an in-memory map that
// lives for the life of the process, so data is lost on restart.

export interface KvLike {
  get(key: string): Promise<string | null>
  put(key: string, value: string, options?: { expirationTtl?: number }): Promise<unknown>
  delete(key: string): Promise<unknown>
}

interface MemEntry { value: string; expires: number | null }

export function memoryKv(now: () => number = Date.now): KvLike {
  const map = new Map<string, MemEntry>()
  return {
    async get(key) {
      const entry = map.get(key)
      if (!entry) return null
      if (entry.expires !== null && entry.expires <= now()) {
        map.delete(key)
        return null
      }
      return entry.value
    },
    async put(key, value, options) {
      const ttl = options?.expirationTtl
      map.set(key, { value, expires: ttl ? now() + ttl * 1000 : null })
    },
    async delete(key) {
      map.delete(key)
    },
  }
}

let fallback: KvLike | null = null

/** The part of a Cloudflare env that kvFor reads. */
export type KvEnv = { KALMATE_KV?: unknown } | null

/** The KV namespace for this request, or the shared in-memory fallback. */
export function kvFor(env?: KvEnv): KvLike {
  const bound = env?.KALMATE_KV as Partial<KvLike> | undefined
  if (bound && typeof bound.get === 'function') return bound as KvLike
  fallback ??= memoryKv()
  return fallback
}
