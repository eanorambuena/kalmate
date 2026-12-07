// Billing persistence. One interface, two implementations:
//  - D1 (binding TICKERS_DB, same database as accounts). Every state change is one statement or one
//    atomic batch. The checkout claim and the cancel lease are conditional writes whose changes count says
//    who won. An event and every state write it causes share a batch, gated on the event's own nonce, so a
//    duplicate or concurrent delivery applies nothing and a crash rolls the whole batch back.
//  - KV (dev and tests only; production refuses to run without D1). KV has no batch or conditional write,
//    so each operation runs under the in-process lock. That is best effort across isolates.
//
// Two tables of state:
//  - billing_subscriptions: the checkout slot, one row per account. It only decides who may create a
//    checkout. status: pending (a checkout exists, unpaid) or canceled (slot free).
//  - billing_refs: one row per provider reference (checkout or subscription). The plan is derived from these.
import type { KvLike } from '../auth/kv.ts'
import type { UserStore } from '../auth/users.ts'
import type { PlanId } from './plans.ts'

export type SubState = 'pending' | 'active' | 'canceling' | 'canceled'
export type RefStatus = 'pending' | 'active' | 'canceling' | 'canceled' | 'failed'

/** How long a claimed checkout that already has a URL is reused before another caller may replace it. */
export const PENDING_TTL_MS = 15 * 60 * 1000
/**
 * How long a claim without a URL blocks other callers. It must be longer than the provider timeout
 * (PROVIDER_TIMEOUT_MS), so a live winner always finishes before anyone else may claim. Otherwise a second
 * caller would create a second provider checkout for the same account.
 */
export const CLAIM_LEASE_MS = 30 * 1000
/** Timeout on every provider call made from a request. */
export const PROVIDER_TIMEOUT_MS = 10 * 1000
/** How long a cancel holds the row. After it, a repeat cancel may take over (recovers a dead isolate). */
export const CANCEL_LEASE_MS = 30 * 1000

/** Statuses that keep Pro. A canceling subscription stays Pro until the provider confirms the cancel. */
export const ENTITLED: readonly RefStatus[] = ['active', 'canceling']

export interface SubRow {
  userId: string
  provider: string
  status: SubState
  providerRef: string | null
  checkoutUrl: string | null
  updatedAt: number
}

export interface RefRow {
  provider: string
  providerRef: string
  userId: string
  status: RefStatus
  paidUntil: number | null
  leaseUntil: number | null
  updatedAt: number
}

/** One change to a reference's state, with the event that caused it when there is one. */
export interface RefChange {
  userId: string
  provider: string
  providerRef: string
  /** The status the reference moves to. */
  to: RefStatus
  paidUntil: number | null
  now: number
  /** Only move a row that is still pending (a Flow rejection). */
  onlyFromPending?: boolean
  /** Provider event id. When set, the change applies once, recorded with this id. */
  event?: { id: string; status: 'paid' | 'canceled' | 'failed' }
}

/** Whether the user holds a paid reference now. 'none' means no paid history, so a manual plan is left alone. */
export type PlanState = 'none' | 'entitled' | 'lapsed'

export interface BillingStore {
  getSub(userId: string): Promise<SubRow | null>
  /** Claims the checkout slot with one conditional write. True only for the one caller that may create a provider checkout. */
  claimCheckout(userId: string, provider: string, now: number, ttlMs: number): Promise<boolean>
  /** Stores the provider's answer for a claim made at `claimedAt`. No-op when the claim was lost. */
  finishCheckout(userId: string, claimedAt: number, providerRef: string, url: string): Promise<void>
  /** Gives up a claim made at `claimedAt` after the provider call failed. */
  releaseCheckout(userId: string, claimedAt: number): Promise<void>
  /** Records a provider reference as pending for the account. Idempotent; the first owner is kept. */
  recordRef(provider: string, providerRef: string, userId: string, now: number): Promise<void>
  ownerOf(provider: string, providerRef: string): Promise<string | null>
  /**
   * Every reference a cancel must end: each active one, and each canceling one whose lease has expired.
   * An account can hold more than one live reference (a checkout approved after its pending TTL, while a
   * newer checkout was created), so a cancel ends all of them, oldest first.
   */
  listCancelable(userId: string, now: number): Promise<RefRow[]>
  /** Moves the account's pending checkouts to canceled. True when there was one. */
  cancelPending(userId: string, now: number): Promise<boolean>
  /** active -> canceling with a lease, or takes over a canceling row whose lease expired. True for the single winner. */
  beginCancel(userId: string, provider: string, providerRef: string, now: number, leaseMs: number): Promise<boolean>
  /** Puts a canceling row back to active after the provider refused the cancel. */
  revertCancel(userId: string, provider: string, providerRef: string): Promise<void>
  planState(userId: string, now: number): Promise<PlanState>
  /**
   * Applies a change to one reference and recomputes the account's plan from all its references, atomically.
   * With an event, returns false when that event was already applied (nothing changes). Otherwise true.
   */
  commit(users: UserStore, change: RefChange): Promise<boolean>
}

/** Whether a slot may be claimed now. Pure, so the D1 and KV versions agree. */
export function claimable(row: Pick<SubRow, 'status' | 'checkoutUrl' | 'updatedAt'>, now: number, ttlMs: number): boolean {
  if (row.status === 'canceled') return true
  if (row.status !== 'pending') return false
  return row.checkoutUrl ? row.updatedAt < now - ttlMs : row.updatedAt < now - CLAIM_LEASE_MS
}

/** Whether a reference's stored state still entitles the user at `now`. */
export function entitledAt(row: Pick<RefRow, 'status' | 'paidUntil'>, now: number): boolean {
  return (ENTITLED as readonly string[]).includes(row.status) && (row.paidUntil === null || row.paidUntil > now)
}

/** The plan implied by a user's reference rows. Pure, so D1 and KV compute the same answer. */
export function planFromRefs(rows: readonly Pick<RefRow, 'status' | 'paidUntil'>[], now: number): PlanId {
  return rows.some(r => entitledAt(r, now)) ? 'pro' : 'free'
}

/**
 * When the entitlement from these rows ends: the latest paid_until among the entitled rows, or null when any
 * entitled row has no end (a renewing subscription) or there is none. Pure; the D1 batch computes the same value.
 */
export function proUntilFromRefs(rows: readonly Pick<RefRow, 'status' | 'paidUntil'>[], now: number): number | null {
  const live = rows.filter(r => entitledAt(r, now))
  if (live.length === 0 || live.some(r => r.paidUntil === null)) return null
  return Math.max(...live.map(r => r.paidUntil as number))
}

// ---------- D1 ----------

export interface D1Like {
  prepare(sql: string): {
    bind(...args: unknown[]): {
      first<T = unknown>(): Promise<T | null>
      all<T = unknown>(): Promise<{ results?: T[] }>
      run(): Promise<unknown>
    }
  }
  /** Runs statements in order as one transaction. Results are in the same order. */
  batch(statements: unknown[]): Promise<unknown[]>
}

type SubDbRow = {
  user_id: string
  provider: string
  status: SubState
  provider_ref: string | null
  checkout_url: string | null
  updated_at: number
}

type RefDbRow = {
  provider: string
  provider_ref: string
  user_id: string
  status: RefStatus
  paid_until: number | null
  lease_until: number | null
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

const toRef = (r: RefDbRow): RefRow => ({
  provider: r.provider,
  providerRef: r.provider_ref,
  userId: r.user_id,
  status: r.status,
  paidUntil: r.paid_until === null ? null : Number(r.paid_until),
  leaseUntil: r.lease_until === null ? null : Number(r.lease_until),
  updatedAt: Number(r.updated_at),
})

export function d1BillingStore(db: D1Like): BillingStore {
  const prep = (sql: string, ...args: unknown[]) => db.prepare(sql).bind(...args)
  const run = (sql: string, ...args: unknown[]) => prep(sql, ...args).run()
  const ENTITLED_SQL = "('active', 'canceling')"
  return {
    async getSub(userId) {
      const row = await db.prepare('SELECT * FROM billing_subscriptions WHERE user_id = ?').bind(userId).first<SubDbRow>()
      return row ? toRow(row) : null
    },
    async claimCheckout(userId, provider, now, ttlMs) {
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
    async recordRef(provider, providerRef, userId, now) {
      await run(
        `INSERT OR IGNORE INTO billing_refs (provider, provider_ref, user_id, created_at, status, updated_at)
         VALUES (?, ?, ?, ?, 'pending', ?)`,
        provider, providerRef, userId, now, now,
      )
    },
    async ownerOf(provider, providerRef) {
      const row = await db.prepare('SELECT user_id FROM billing_refs WHERE provider = ? AND provider_ref = ?')
        .bind(provider, providerRef).first<{ user_id: string }>()
      return row?.user_id ?? null
    },
    async listCancelable(userId, now) {
      const { results } = await db.prepare(
        `SELECT * FROM billing_refs WHERE user_id = ?
           AND (status = 'active' OR (status = 'canceling' AND lease_until < ?))
         ORDER BY updated_at ASC`,
      ).bind(userId, now).all<RefDbRow>()
      return (results ?? []).map(toRef)
    },
    async cancelPending(userId, now) {
      const [refs] = await db.batch([
        prep(`UPDATE billing_refs SET status = 'canceled', updated_at = ? WHERE user_id = ? AND status = 'pending'`, now, userId),
        prep(`UPDATE billing_subscriptions SET status = 'canceled', updated_at = ? WHERE user_id = ? AND status = 'pending'`, now, userId),
      ])
      return changesOf(refs) > 0
    },
    async beginCancel(userId, provider, providerRef, now, leaseMs) {
      const res = await run(
        `UPDATE billing_refs SET status = 'canceling', lease_until = ?, updated_at = ?
         WHERE provider = ? AND provider_ref = ? AND user_id = ?
           AND (status = 'active' OR (status = 'canceling' AND lease_until < ?))`,
        now + leaseMs, now, provider, providerRef, userId, now,
      )
      return changesOf(res) === 1
    },
    async revertCancel(userId, provider, providerRef) {
      await run(
        `UPDATE billing_refs SET status = 'active', lease_until = NULL
         WHERE provider = ? AND provider_ref = ? AND user_id = ? AND status = 'canceling'`,
        provider, providerRef, userId,
      )
    },
    async planState(userId, now) {
      const paid = await db.prepare(
        `SELECT 1 AS x FROM billing_refs WHERE user_id = ? AND status IN ('active', 'canceling', 'canceled') LIMIT 1`,
      ).bind(userId).first()
      if (!paid) return 'none'
      const live = await db.prepare(
        `SELECT 1 AS x FROM billing_refs WHERE user_id = ? AND status IN ${ENTITLED_SQL}
           AND (paid_until IS NULL OR paid_until > ?) LIMIT 1`,
      ).bind(userId, now).first()
      return live ? 'entitled' : 'lapsed'
    },
    async commit(_users, c) {
      // Every statement is gated on the event's own row (nonce), so only the batch that inserted that row
      // changes anything. Without an event the gate is always true.
      const nonce = c.event ? crypto.randomUUID() : ''
      const gate = c.event ? 'EXISTS (SELECT 1 FROM billing_events WHERE event_id = ? AND nonce = ?)' : '1 = 1'
      const gateArgs = c.event ? [c.event.id, nonce] : []
      const statements: unknown[] = []
      if (c.event) {
        statements.push(prep(
          `INSERT OR IGNORE INTO billing_events (event_id, provider, provider_ref, user_id, status, received_at, nonce)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          c.event.id, c.provider, c.providerRef, c.userId, c.event.status, c.now, nonce,
        ))
      }
      statements.push(prep(
        `UPDATE billing_refs SET status = ?, paid_until = ?, lease_until = NULL, updated_at = ?
         WHERE provider = ? AND provider_ref = ? AND user_id = ?
           ${c.onlyFromPending ? "AND status = 'pending'" : ''} AND ${gate}`,
        c.to, c.paidUntil, c.now, c.provider, c.providerRef, c.userId, ...gateArgs,
      ))
      statements.push(prep(
        `UPDATE billing_subscriptions SET status = 'canceled', updated_at = ?
         WHERE user_id = ? AND provider_ref = ? AND status = 'pending' AND ${gate}`,
        c.now, c.userId, c.providerRef, ...gateArgs,
      ))
      // The plan and its expiry come from the same rows, in the same batch. pro_until is the latest paid_until
      // of the entitled rows, or NULL when one of them renews. Mirrors proUntilFromRefs.
      statements.push(prep(
        `UPDATE users SET
           plan = CASE WHEN EXISTS (
             SELECT 1 FROM billing_refs WHERE user_id = ? AND status IN ${ENTITLED_SQL}
               AND (paid_until IS NULL OR paid_until > ?)
           ) THEN 'pro' ELSE 'free' END,
           pro_until = (
             SELECT CASE WHEN COUNT(*) = 0 OR SUM(CASE WHEN paid_until IS NULL THEN 1 ELSE 0 END) > 0
                         THEN NULL ELSE MAX(paid_until) END
             FROM billing_refs WHERE user_id = ? AND status IN ${ENTITLED_SQL}
               AND (paid_until IS NULL OR paid_until > ?)
           )
         WHERE id = ? AND ${gate}`,
        c.userId, c.now, c.userId, c.now, c.userId, ...gateArgs,
      ))
      const results = await db.batch(statements)
      return c.event ? changesOf(results[0]) === 1 : true
    },
  }
}

// ---------- KV (dev and tests) ----------

/** Same shape the slot has always had in KV. */
interface SubRecord {
  provider: string
  ref: string | null
  state: 'pending' | 'canceled' | 'active' | 'canceling'
  url?: string | null
  at: number
}

interface RefRecord {
  provider: string
  providerRef: string
  userId: string
  status: RefStatus
  paidUntil: number | null
  leaseUntil: number | null
  updatedAt: number
}

const subKey = (userId: string) => `billing:sub:${userId}`
const refKey = (provider: string, ref: string) => `billing:ref:${provider}:${ref}`
const refsOfKey = (userId: string) => `billing:refs:${userId}`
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

async function readRef(kv: KvLike, provider: string, ref: string): Promise<RefRecord | null> {
  const raw = await kv.get(refKey(provider, ref))
  return raw ? JSON.parse(raw) as RefRecord : null
}

async function userRefIds(kv: KvLike, userId: string): Promise<string[]> {
  const raw = await kv.get(refsOfKey(userId))
  return raw ? JSON.parse(raw) as string[] : []
}

async function userRefs(kv: KvLike, userId: string): Promise<RefRecord[]> {
  const out: RefRecord[] = []
  for (const id of await userRefIds(kv, userId)) {
    const [provider = '', ...rest] = id.split('|')
    const r = await readRef(kv, provider, rest.join('|'))
    if (r) out.push(r)
  }
  return out
}

export function kvBillingStore(kv: KvLike, users?: UserStore): BillingStore {
  const write = (userId: string, rec: SubRecord) => kv.put(subKey(userId), JSON.stringify(rec))
  const writeRef = (r: RefRecord) => kv.put(refKey(r.provider, r.providerRef), JSON.stringify(r))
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
    async recordRef(provider, providerRef, userId, now) {
      // Keep the first owner and the first record: a repeat must not move a reference to another account.
      if (await kv.get(refKey(provider, providerRef))) return
      await writeRef({ provider, providerRef, userId, status: 'pending', paidUntil: null, leaseUntil: null, updatedAt: now })
      const ids = await userRefIds(kv, userId)
      await kv.put(refsOfKey(userId), JSON.stringify([...ids, `${provider}|${providerRef}`]))
    },
    async ownerOf(provider, providerRef) {
      return (await readRef(kv, provider, providerRef))?.userId ?? null
    },
    listCancelable(userId, now) {
      return withUserLock(userId, async () => (await userRefs(kv, userId))
        .filter(r => r.status === 'active' || (r.status === 'canceling' && (r.leaseUntil ?? 0) < now))
        .sort((a, b) => a.updatedAt - b.updatedAt)
        .map(r => ({ ...r })))
    },
    cancelPending(userId, now) {
      return withUserLock(userId, async () => {
        let any = false
        for (const r of await userRefs(kv, userId)) {
          if (r.status !== 'pending') continue
          await writeRef({ ...r, status: 'canceled', updatedAt: now })
          any = true
        }
        const rec = await readRecord(kv, userId)
        if (rec?.state === 'pending') await write(userId, { ...rec, state: 'canceled' })
        return any
      })
    },
    beginCancel(userId, provider, providerRef, now, leaseMs) {
      return withUserLock(userId, async () => {
        const r = await readRef(kv, provider, providerRef)
        if (!r || r.userId !== userId) return false
        const takeable = r.status === 'active' || (r.status === 'canceling' && (r.leaseUntil ?? 0) < now)
        if (!takeable) return false
        await writeRef({ ...r, status: 'canceling', leaseUntil: now + leaseMs, updatedAt: now })
        return true
      })
    },
    revertCancel(userId, provider, providerRef) {
      return withUserLock(userId, async () => {
        const r = await readRef(kv, provider, providerRef)
        if (r && r.userId === userId && r.status === 'canceling') await writeRef({ ...r, status: 'active', leaseUntil: null })
      })
    },
    async planState(userId, now) {
      const rows = await userRefs(kv, userId)
      if (!rows.some(r => r.status === 'active' || r.status === 'canceling' || r.status === 'canceled')) return 'none'
      return planFromRefs(rows, now) === 'pro' ? 'entitled' : 'lapsed'
    },
    commit(u, c) {
      const store = u ?? users
      if (!store) throw new Error('kvBillingStore.commit needs the user store')
      return withUserLock(c.userId, async () => {
        if (c.event && await kv.get(eventKey(c.event.id))) return false
        const r = await readRef(kv, c.provider, c.providerRef)
        if (r && r.userId === c.userId && !(c.onlyFromPending && r.status !== 'pending')) {
          await writeRef({ ...r, status: c.to, paidUntil: c.paidUntil, leaseUntil: null, updatedAt: c.now })
        }
        const rec = await readRecord(kv, c.userId)
        if (rec && rec.ref === c.providerRef && rec.state === 'pending') await write(c.userId, { ...rec, state: 'canceled' })
        const rows = await userRefs(kv, c.userId)
        await store.setPlan(c.userId, planFromRefs(rows, c.now), proUntilFromRefs(rows, c.now))
        if (c.event) await kv.put(eventKey(c.event.id), '1')
        return true
      })
    },
  }
}

/**
 * The store for a request. D1 when TICKERS_DB is bound. KV only when BILLING_ENV is 'test' or 'dev'.
 * Otherwise null: production refuses to run billing without an atomic store (routes answer 503).
 */
export function billingStoreFor(env: any, kv: KvLike, users: UserStore): BillingStore | null {
  const d1 = env?.TICKERS_DB
  if (d1 && typeof d1.prepare === 'function' && typeof d1.batch === 'function') return d1BillingStore(d1 as D1Like)
  if (env?.BILLING_ENV === 'test' || env?.BILLING_ENV === 'dev') return kvBillingStore(kv, users)
  return null
}
