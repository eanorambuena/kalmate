/** A small TTL cache that evicts the oldest entry once `max` entries are stored. */
export interface TtlCache {
  get<T>(key: string): T | null
  set(key: string, data: unknown, ttlMs: number): void
}

const DEFAULT_MAX_SIZE = 100

export function createCache(max = DEFAULT_MAX_SIZE): TtlCache {
  const entries = new Map<string, { data: unknown; expiry: number }>()
  return {
    get<T>(key: string): T | null {
      const entry = entries.get(key)
      if (!entry) return null
      if (Date.now() > entry.expiry) {
        entries.delete(key)
        return null
      }
      return entry.data as T
    },
    set(key: string, data: unknown, ttlMs: number) {
      if (!entries.has(key)) {
        while (entries.size >= max) {
          const oldest = entries.keys().next().value
          if (oldest === undefined) break
          entries.delete(oldest)
        }
      }
      entries.set(key, { data, expiry: Date.now() + ttlMs })
    },
  }
}

// Shared default instance, kept for callers that have not moved to their own cache.
const shared = createCache()

export function getCached<T>(key: string): T | null {
  return shared.get<T>(key)
}

export function setCache(key: string, data: unknown, ttlMs: number) {
  shared.set(key, data, ttlMs)
}
