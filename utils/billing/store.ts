// Billing persistence. One interface, two implementations:
//  - D1 (binding TICKERS_DB, same database as accounts): every state change is one conditional SQL
//    statement, and the changes count says whether this caller won. This is what makes checkout,
//    cancel and webhook dedupe exact across Worker isolates.
//  - KV (KALMATE_KV, or the in-memory fallback in dev and tests): used only when D1 is not bound.
//    KV has no conditional write, so each operation runs under the in-process lock. Across isolates
//    that is best effort, which is why D1 is preferred.
import type { KvLike } from '../auth/kv.ts'

export type SubState = 'pending' | 'active' | 'canceling' | 'canceled'

/** How long a claimed checkout that already has a URL is reused before another caller may replace it. */
export const PENDING_TTL_MS = 15 * 60 * 1000
/** How long a claim without a URL (the winner is still calling the provider) blocks other callers. */
export const CLAIM_LEASE_MS = 30 * 1000

export interface SubRow {
  userId: string
  provider: string
  status: SubState
  providerRef: string | null
  checkoutUrl: string | null
  updatedAt: number
}

export interface EventRecord {
  provider: string
  providerRef: string
  userId: string
  status: 'paid' | 'canceled' | 'failed'
}

export interface BillingStore {
  getSub(userId: string): Promise<SubRow | null>
  /**
   * Claims the checkout slot for `userId` with one conditional write. True only for the single caller
   * that may create a provider checkout. Succeeds when there is no row, when the row is canceled, or when
   * it is pending and stale (see `claimable`).
   */
  claimCheckout(userId: string, provider: string, now: number, ttlMs: number): Promise<boolean>
  /** Stores the provider's answer for a claim made at `claimedAt`. No-op when the claim was lost. */
  finishCheckout(userId: string, claimedAt: number, providerRef: string, url: string): Promise<void>
  /** Gives up a claim made at `claimedAt` after the provider call failed, so the next caller can retry. */
  releaseCheckout(userId: string, claimedAt: number): Promise<void>
  /** Moves the status from `from` to `to` only if it is currently `from`. True when this call did it. */
  transition(userId: string, from: SubState, to: SubState, now: number): Promise<boolean>
  /** Sets the status for the account's row only when its provider reference is `providerRef`. */
  setStatusForRef(userId: string, providerRef: string, to: SubState, now: number): Promise<void>
  recordRef(provider: string, providerRef: string, userId: string, now: number): Promise<void>
  ownerOf(provider: string, providerRef: string): Promise<string | null>
  /** Claims a webhook event. True the first time, false for every repeat. */
  claimEvent(eventId: string, record: EventRecord, now: number): Promise<boolean>
  /** Un-claims an event whose application failed, so the provider's retry can apply it. */
  releaseEvent(eventId: string): Promise<void>
}

/** Whether a row's checkout slot may be claimed now. Pure, so the D1 and KV versions agree. */
export function claimable(row: Pick<SubRow, 'status' | 'checkoutUrl' | 'updatedAt'>, now: number, ttlMs: number): boolean {
  if (row.status === 'canceled') return true
  if (row.status !== 'pending') return false
  return row.checkoutUrl ? row.updatedAt < now - ttlMs : row.updatedAt < now - CLAIM_LEASE_MS
}

// ---------- D1 ----------

export interface D1Like {
  prepare(sql: string): {
    bind(...args: unknown[]): {
      first<T = unknown>(): Promise<T | null>
      run(): Promise<unknown>
    }
  }
}

type SubDbRow = {
  user_id: string
  provider: string
  status: SubState
  provider_ref: string | null
  checkout_url: string | null
  updated_at: number
}

const changesOf = (res: unknown): number => Number((res as { meta?: { changes?: number } })?.meta?.changes ?? 0)

const toRow = (r: SubDbRow): SubRow => ({
  userId: r.user_id,
  provider: r.provider,
  status: r.status,
  providerRef: r.provider_ref,
  checkoutUrl: r.checkout_url,
  updatedAt: Number(r.updated_at),
})

export function d1BillingStore(db: D1Like): BillingStore {
  const run = (sql: string, ...args: unknown[]) => db.prepare(sql).bind(...args).run()
  return {
    async getSub(userId) {
      const row = await db.prepare('SELECT * FROM billing_subscriptions WHERE user_id = ?').bind(userId).first<SubDbRow>()
      return row ? toRow(row) : null
    },
    async claimCheckout(userId, provider, now, ttlMs) {
      // One statement: insert the slot, or take over a row that is canceled or stale. The WHERE on the
      // conflict branch is the whole lock; changes is 1 only for the winner.
      const res = await run(
        `INSERT INTO billing_subscriptions (user_id, provider, status, provider_ref, checkout_url, updated_at)
         VALUES (?, ?, 'pending', NULL, NULL, ?)
         ON CONFLICT(user_id) DO UPDATE SET
           provider = excluded.provider, status = 'pending', provider_ref = NULL, checkout_url = NULL,
           updated_at = excluded.updated_at
         WHERE billing_subscriptions.status = 'canceled'
            OR (billing_subscriptions.status = 'pending' AND (
                 (billing_subscriptions.checkout_url IS NOT NULL AND billing_subscriptions.updated_at < ?)
              OR (billing_subscriptions.checkout_url IS NULL AND billing_subscriptions.updated_at < ?)))`,
        userId, provider, now, now - ttlMs, now - CLAIM_LEASE_MS,
      )
      return changesOf(res) === 1
    },
    async finishCheckout(userId, claimedAt, providerRef, url) {
      await run(
        `UPDATE billing_subscriptions SET provider_ref = ?, checkout_url = ?
         WHERE user_id = ? AND status = 'pending' AND updated_at = ?`,
        providerRef, url, userId, claimedAt,
      )
    },
    async releaseCheckout(userId, claimedAt) {
      await run(
        `UPDATE billing_subscriptions SET status = 'canceled', checkout_url = NULL
         WHERE user_id = ? AND status = 'pending' AND updated_at = ?`,
        userId, claimedAt,
      )
    },
    async transition(userId, from, to, now) {
      const res = await run(
        'UPDATE billing_subscriptions SET status = ?, updated_at = ? WHERE user_id = ? AND status = ?',
        to, now, userId, from,
      )
      return changesOf(res) === 1
    },
    async setStatusForRef(userId, providerRef, to, now) {
      await run(
        'UPDATE billing_subscriptions SET status = ?, updated_at = ? WHERE user_id = ? AND provider_ref = ?',
        to, now, userId, providerRef,
      )
    },
    async recordRef(provider, providerRef, userId, now) {
      await run(
        'INSERT OR IGNORE INTO billing_refs (provider, provider_ref, user_id, created_at) VALUES (?, ?, ?, ?)',
        provider, providerRef, userId, now,
      )
    },
    async ownerOf(provider, providerRef) {
      const row = await db.prepare('SELECT user_id FROM billing_refs WHERE provider = ? AND provider_ref = ?')
        .bind(provider, providerRef).first<{ user_id: string }>()
      return row?.user_id ?? null
    },
    async claimEvent(eventId, rec, now) {
      const res = await run(
        `INSERT OR IGNORE INTO billing_events (event_id, provider, provider_ref, user_id, status, received_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
        eventId, rec.provider, rec.providerRef, rec.userId, rec.status, now,
      )
      return changesOf(res) === 1
    },
    async releaseEvent(eventId) {
      await run('DELETE FROM billing_events WHERE event_id = ?', eventId)
    },
  }
}

// ---------- KV fallback ----------

/** Same record shape the KV store has always used, so existing KV data still reads. */
interface SubRecord {
  provider: string
  ref: string | null
  state: SubState
  url?: string | null
  at: number
}

const subKey = (userId: string) => `billing:sub:${userId}`
const refKey = (provider: string, ref: string) => `billing:ref:${provider}:${ref}`
const eventKey = (eventId: string) => `billing:event:${eventId}`

// Per-account serialisation inside one isolate. Each caller waits for the previous one to finish.
const locks = new Map<string, Promise<unknown>>()

export function withUserLock<T>(userId: string, fn: () => Promise<T>): Promise<T> {
  const prev = locks.get(userId) ?? Promise.resolve()
  const run = prev.catch(() => undefined).then(fn)
  const tail = run.catch(() => undefined)
  locks.set(userId, tail)
  void tail.then(() => {
    if (locks.get(userId) === tail) locks.delete(userId)
  })
  return run
}

const toKvRow = (userId: string, r: SubRecord): SubRow => ({
  userId,
  provider: r.provider,
  status: r.state,
  providerRef: r.ref ?? null,
  checkoutUrl: r.url ?? null,
  updatedAt: r.at,
})

async function readRecord(kv: KvLike, userId: string): Promise<SubRecord | null> {
  const raw = await kv.get(subKey(userId))
  if (!raw) return null
  try {
    return JSON.parse(raw) as SubRecord
  } catch {
    return null
  }
}

export function kvBillingStore(kv: KvLike): BillingStore {
  const write = (userId: string, rec: SubRecord) => kv.put(subKey(userId), JSON.stringify(rec))
  return {
    async getSub(userId) {
      const rec = await readRecord(kv, userId)
      return rec ? toKvRow(userId, rec) : null
    },
    claimCheckout(userId, provider, now, ttlMs) {
      return withUserLock(userId, async () => {
        const rec = await readRecord(kv, userId)
        if (rec && !claimable(toKvRow(userId, rec), now, ttlMs)) return false
        await write(userId, { provider, ref: null, state: 'pending', at: now })
        return true
      })
    },
    finishCheckout(userId, claimedAt, providerRef, url) {
      return withUserLock(userId, async () => {
        const rec = await readRecord(kv, userId)
        if (!rec || rec.state !== 'pending' || rec.at !== claimedAt) return
        await write(userId, { ...rec, ref: providerRef, url })
      })
    },
    releaseCheckout(userId, claimedAt) {
      return withUserLock(userId, async () => {
        const rec = await readRecord(kv, userId)
        if (!rec || rec.state !== 'pending' || rec.at !== claimedAt) return
        await write(userId, { ...rec, state: 'canceled', url: null })
      })
    },
    transition(userId, from, to, now) {
      return withUserLock(userId, async () => {
        const rec = await readRecord(kv, userId)
        if (!rec || rec.state !== from) return false
        await write(userId, { ...rec, state: to, at: now })
        return true
      })
    },
    setStatusForRef(userId, providerRef, to, now) {
      return withUserLock(userId, async () => {
        const rec = await readRecord(kv, userId)
        if (!rec || rec.ref !== providerRef) return
        await write(userId, { ...rec, state: to, at: now })
      })
    },
    async recordRef(provider, providerRef, userId) {
      await kv.put(refKey(provider, providerRef), userId)
    },
    async ownerOf(provider, providerRef) {
      return kv.get(refKey(provider, providerRef))
    },
    claimEvent(eventId, rec) {
      return withUserLock(rec.userId, async () => {
        if (await kv.get(eventKey(eventId))) return false
        await kv.put(eventKey(eventId), '1')
        return true
      })
    },
    async releaseEvent(eventId) {
      await kv.delete(eventKey(eventId))
    },
  }
}

/** D1 when the TICKERS_DB binding exists, otherwise the KV fallback. */
export function billingStoreFor(env: any, kv: KvLike): BillingStore {
  const d1 = env?.TICKERS_DB
  return d1 && typeof d1.prepare === 'function' ? d1BillingStore(d1 as D1Like) : kvBillingStore(kv)
}
