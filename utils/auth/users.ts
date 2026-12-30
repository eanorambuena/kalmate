// Account records. Two stores with one interface:
//  - D1 (binding TICKERS_DB, same database as the ticker cache): `users.username` is UNIQUE, so
//    the database itself refuses a second registration of the same name. This is the real fix.
//  - KV (KALMATE_KV, or the in-memory fallback in dev and tests): used only when D1 is not bound.
//    KV has no conditional write, so registration does check-then-put-then-verify. Two requests
//    that interleave can still both pass the check; that residual is why D1 is preferred.
import type { PlanId } from '../billing/plans.ts'
import { parsePlan } from '../billing/plans.ts'
import type { PasswordRecord } from './crypto.ts'
import { kvFor, memoryKv, type KvLike } from './kv.ts'

export interface StoredUser extends PasswordRecord {
  id: string
  username: string
  createdAt: string
  plan: PlanId
  /** Earliest end of the billing-derived Pro entitlement (ms). Null: no expiry. */
  proUntil?: number | null
}

export interface UserStore {
  /** False when the username is already taken (or, on KV, when the post-write check finds another owner). */
  insert(user: StoredUser): Promise<boolean>
  byUsername(username: string): Promise<StoredUser | null>
  byId(id: string): Promise<StoredUser | null>
  byGoogleSub(sub: string): Promise<StoredUser | null>
  hasGoogle(id: string): Promise<boolean>
  /** False when that Google account belongs to someone else or this account already has one. */
  linkGoogle(id: string, sub: string): Promise<boolean>
  /** False when no account has that id. */
  setPlan(id: string, plan: PlanId, proUntil?: number | null): Promise<boolean>
}

/** Everything the account logic needs: sessions live in KV, account records in `users`. */
export interface AccountDb {
  kv: KvLike
  users: UserStore
}

export function userKey(username: string): string {
  return `user:${username}`
}

export function accountIndexKey(userId: string): string {
  return `account:${userId}`
}

export function googleSubKey(sub: string): string {
  return `google:${sub}`
}

export function googleUserKey(userId: string): string {
  return `google-user:${userId}`
}

interface D1Statement {
  bind(...args: unknown[]): {
    first<T = unknown>(): Promise<T | null>
    run(): Promise<unknown>
  }
}
export interface D1Users {
  prepare(sql: string): D1Statement
}

type Row = { id: string; username: string; salt: string; hash: string; iterations: number; plan: string; created_at: string; pro_until: number | null }

function fromRow(row: Row | null): StoredUser | null {
  if (!row) return null
  return {
    id: row.id,
    username: row.username,
    salt: row.salt,
    hash: row.hash,
    iterations: Number(row.iterations),
    plan: parsePlan(row.plan),
    createdAt: row.created_at,
    proUntil: row.pro_until === null || row.pro_until === undefined ? null : Number(row.pro_until),
  }
}

export function d1UserStore(db: D1Users): UserStore {
  const SELECT = 'SELECT id, username, salt, hash, iterations, plan, created_at, pro_until FROM users WHERE '
  return {
    async insert(user) {
      try {
        await db.prepare('INSERT INTO users (id, username, salt, hash, iterations, plan, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
          .bind(user.id, user.username, user.salt, user.hash, user.iterations, user.plan, user.createdAt).run()
        return true
      } catch (err) {
        if (/UNIQUE/i.test(String((err as Error)?.message ?? err))) return false
        throw err
      }
    },
    async byUsername(username) {
      return fromRow(await db.prepare(`${SELECT}username = ?`).bind(username).first<Row>())
    },
    async byId(id) {
      return fromRow(await db.prepare(`${SELECT}id = ?`).bind(id).first<Row>())
    },
    async byGoogleSub(sub) {
      const sql = 'SELECT u.id, u.username, u.salt, u.hash, u.iterations, u.plan, u.created_at, u.pro_until FROM users u JOIN google_accounts g ON g.user_id = u.id WHERE g.sub = ?'
      return fromRow(await db.prepare(sql).bind(sub).first<Row>())
    },
    async hasGoogle(id) {
      return Boolean(await db.prepare('SELECT sub FROM google_accounts WHERE user_id = ?').bind(id).first())
    },
    async linkGoogle(id, sub) {
      try {
        await db.prepare('INSERT INTO google_accounts (sub, user_id, created_at) VALUES (?, ?, ?)')
          .bind(sub, id, new Date().toISOString()).run()
        return true
      } catch (err) {
        if (/UNIQUE|PRIMARY KEY/i.test(String((err as Error)?.message ?? err))) return false
        throw err
      }
    },
    async setPlan(id, plan, proUntil = null) {
      const existing = await db.prepare(`${SELECT}id = ?`).bind(id).first<Row>()
      if (!existing) return false
      await db.prepare('UPDATE users SET plan = ?, pro_until = ? WHERE id = ?').bind(plan, proUntil, id).run()
      return true
    },
  }
}

export function kvUserStore(kv: KvLike): UserStore {
  const load = async (username: string) => {
    const raw = await kv.get(userKey(username))
    return raw ? JSON.parse(raw) as StoredUser : null
  }
  const byId = async (id: string) => {
    const username = await kv.get(accountIndexKey(id))
    return username ? load(username) : null
  }
  return {
    async insert(user) {
      if (await kv.get(userKey(user.username))) return false
      await kv.put(userKey(user.username), JSON.stringify(user))
      // Re-read: if another request wrote the same name after us, that record is not ours.
      const stored = await load(user.username)
      if (!stored || stored.id !== user.id) return false
      await kv.put(accountIndexKey(user.id), user.username)
      return true
    },
    byUsername: load,
    byId,
    async byGoogleSub(sub) {
      const id = await kv.get(googleSubKey(sub))
      return id ? byId(id) : null
    },
    async hasGoogle(id) {
      return Boolean(await kv.get(googleUserKey(id)))
    },
    async linkGoogle(id, sub) {
      if (await kv.get(googleSubKey(sub)) || await kv.get(googleUserKey(id))) return false
      await kv.put(googleSubKey(sub), id)
      await kv.put(googleUserKey(id), sub)
      return true
    },
    async setPlan(id, plan, proUntil = null) {
      const user = await byId(id)
      if (!user) return false
      user.plan = plan
      user.proUntil = proUntil
      await kv.put(userKey(user.username), JSON.stringify(user))
      return true
    },
  }
}

/** Dev and tests: everything in one in-memory KV. */
export function memoryAccountDb(now?: () => number): AccountDb {
  const kv = memoryKv(now)
  return { kv, users: kvUserStore(kv) }
}

/** D1 when the TICKERS_DB binding exists, otherwise KV (KALMATE_KV or the dev fallback). */
export function accountDbFor(env?: any): AccountDb {
  const kv = kvFor(env)
  const d1 = env?.TICKERS_DB
  return { kv, users: d1 && typeof d1.prepare === 'function' ? d1UserStore(d1) : kvUserStore(kv) }
}
