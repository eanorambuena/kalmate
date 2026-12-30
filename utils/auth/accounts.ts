// Accounts and sessions.
//   account records -> UserStore (D1 `users` table, or KV fallback; see users.ts)
//   session:<sha256(token)> -> { userId, username, expires } in KV (the raw token only lives in the cookie)
// Nothing here reads the request; routes pass the cookie value in, so this module is testable.
import { hashPassword, randomToken, sha256Hex, verifyPassword } from './crypto.ts'
import type { KvLike } from './kv.ts'
import type { AccountDb, StoredUser } from './users.ts'
import type { PlanId } from '../billing/plans.ts'
import { parsePlan } from '../billing/plans.ts'

export const SESSION_COOKIE = 'kalmate-session'
export const SESSION_TTL_SECONDS = 30 * 24 * 60 * 60
export const USERNAME_PATTERN = /^[a-z0-9_.-]{3,32}$/
export const PASSWORD_MIN = 8
export const PASSWORD_MAX = 128

export interface AccountUser {
  id: string
  username: string
}

export interface SessionRecord {
  userId: string
  username: string
  expires: number
}

export type AuthErrorCode = 'usernameInvalid' | 'passwordInvalid' | 'usernameTaken' | 'invalidCredentials' | 'googleTaken'

export class AuthError extends Error {
  code: AuthErrorCode
  constructor(code: AuthErrorCode) {
    super(code)
    this.name = 'AuthError'
    this.code = code
  }
}

/** Lowercased, trimmed username, or AuthError when it does not match USERNAME_PATTERN. */
export function normalizeUsername(raw: unknown): string {
  const name = typeof raw === 'string' ? raw.trim().toLowerCase() : ''
  if (!USERNAME_PATTERN.test(name)) throw new AuthError('usernameInvalid')
  return name
}

/** The password as given (no trimming), or AuthError when its length is out of range. */
export function checkPassword(raw: unknown): string {
  if (typeof raw !== 'string' || raw.length < PASSWORD_MIN || raw.length > PASSWORD_MAX) {
    throw new AuthError('passwordInvalid')
  }
  return raw
}

export function sessionKey(tokenHash: string): string {
  return `session:${tokenHash}`
}

/**
 * Creates the account. The store decides uniqueness (D1 UNIQUE, or KV check-then-verify), so a
 * second registration of a taken name gets usernameTaken and never overwrites the first account.
 * The plan is always 'free' here; the request body is never read for it.
 */
export async function registerUser(db: AccountDb, rawUsername: unknown, rawPassword: unknown, now = new Date()): Promise<AccountUser> {
  const username = normalizeUsername(rawUsername)
  const password = checkPassword(rawPassword)
  const record = await hashPassword(password)
  const user: StoredUser = { id: crypto.randomUUID(), username, ...record, createdAt: now.toISOString(), plan: 'free' }
  if (!await db.users.insert(user)) throw new AuthError('usernameTaken')
  return { id: user.id, username }
}

/**
 * Checks the credentials. Unknown users still run one PBKDF2 round so response time does not reveal
 * which usernames exist. Every failure is the same error.
 */
export async function authenticate(db: AccountDb, rawUsername: unknown, rawPassword: unknown): Promise<AccountUser> {
  const password = typeof rawPassword === 'string' ? rawPassword : ''
  let username: string | null = null
  try { username = normalizeUsername(rawUsername) } catch { username = null }
  const user = username ? await db.users.byUsername(username) : null
  // An account made with Google has no password: it fails like an unknown name.
  if (!user || !user.hash) {
    await hashPassword(password || 'x')
    throw new AuthError('invalidCredentials')
  }
  const ok = await verifyPassword(password, user)
  if (!ok) throw new AuthError('invalidCredentials')
  return { id: user.id, username: user.username }
}

/** A valid username from the part of the email before the @, or `user` when nothing usable is left. */
export function usernameFromEmail(email: string | null): string {
  const base = (email?.split('@')[0] ?? '').toLowerCase().replace(/[^a-z0-9_.-]/g, '').slice(0, 26)
  return base.length >= 3 ? base : 'user'
}

/**
 * The account of a verified Google identity, creating one on first use. Accounts are matched only by
 * Google's account id, never by username or email, so signing in with Google cannot take over a
 * password account. The new account has no password.
 */
export async function signInWithGoogle(
  db: AccountDb,
  identity: { sub: string; email: string | null },
  now = new Date(),
  suffix: () => string = () => randomToken(6).toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 4),
): Promise<{ user: AccountUser; created: boolean }> {
  const existing = await db.users.byGoogleSub(identity.sub)
  if (existing) return { user: { id: existing.id, username: existing.username }, created: false }
  const base = usernameFromEmail(identity.email)
  for (let attempt = 0; attempt < 5; attempt++) {
    const username = attempt === 0 && base !== 'user' ? base : `${base}-${suffix()}`
    const user: StoredUser = { id: crypto.randomUUID(), username, salt: '', hash: '', iterations: 0, createdAt: now.toISOString(), plan: 'free' }
    if (!await db.users.insert(user)) continue
    if (await db.users.linkGoogle(user.id, identity.sub)) return { user: { id: user.id, username }, created: true }
    // Another request linked this Google account first: use that one.
    const winner = await db.users.byGoogleSub(identity.sub)
    if (winner) return { user: { id: winner.id, username: winner.username }, created: false }
    break
  }
  throw new AuthError('usernameTaken')
}

/** Adds Google sign-in to the signed-in account. Linking the same Google account again is fine. */
export async function linkGoogle(db: AccountDb, account: AccountUser, sub: string): Promise<void> {
  const owner = await db.users.byGoogleSub(sub)
  if (owner?.id === account.id) return
  if (owner || !await db.users.linkGoogle(account.id, sub)) throw new AuthError('googleTaken')
}

/** Creates a session and returns the raw token for the cookie. Only its SHA-256 is stored. */
export async function createSession(kv: KvLike, user: AccountUser, now = Date.now()): Promise<string> {
  const token = randomToken(32)
  const record: SessionRecord = { userId: user.id, username: user.username, expires: now + SESSION_TTL_SECONDS * 1000 }
  await kv.put(sessionKey(await sha256Hex(token)), JSON.stringify(record), { expirationTtl: SESSION_TTL_SECONDS })
  return token
}

/** The signed-in account for a raw token, or null when missing, unknown or expired. */
export async function lookupSession(kv: KvLike, token: string | null | undefined, now = Date.now()): Promise<AccountUser | null> {
  if (!token || token.length > 128) return null
  const key = sessionKey(await sha256Hex(token))
  const raw = await kv.get(key)
  if (!raw) return null
  let record: SessionRecord
  try { record = JSON.parse(raw) as SessionRecord } catch { return null }
  if (!record.userId || typeof record.expires !== 'number' || record.expires <= now) {
    await kv.delete(key)
    return null
  }
  return { id: record.userId, username: record.username }
}

export async function destroySession(kv: KvLike, token: string | null | undefined): Promise<void> {
  if (!token) return
  await kv.delete(sessionKey(await sha256Hex(token)))
}

/**
 * The plan for a signed-in account, as of `now`. Missing or unknown rows are free.
 * A Pro plan whose billing-derived period has ended (proUntil in the past) reads as Free, and that downgrade
 * is persisted here, so the next read needs no query. Manual Pro (proUntil null) is never touched.
 */
export async function accountPlanFor(db: AccountDb, account: AccountUser, now = Date.now()): Promise<PlanId> {
  const user = await db.users.byId(account.id)
  if (!user || user.username !== account.username) return 'free'
  const plan = parsePlan(user.plan ?? 'free')
  if (plan === 'pro' && user.proUntil != null && user.proUntil <= now) {
    // Idempotent: a repeat read finds the same expired period and writes the same Free plan.
    await db.users.setPlan(user.id, 'free', null)
    return 'free'
  }
  return plan
}

/**
 * Server-side only: sets an account's plan. Not reachable from any route. Call it from a verified
 * payment webhook (signature checked) once a provider exists. Throws when the user does not exist.
 */
export async function setUserPlan(db: AccountDb, userId: string, plan: PlanId, proUntil: number | null = null): Promise<void> {
  if (parsePlan(plan) !== plan) throw new Error('setUserPlan: unknown plan')
  if (!await db.users.setPlan(userId, plan, proUntil)) throw new Error('setUserPlan: unknown user')
}

/** Reads one cookie value out of a Cookie header. */
export function readSessionCookie(header: string | null | undefined): string | null {
  if (!header) return null
  for (const part of header.split(';')) {
    const eq = part.indexOf('=')
    if (eq === -1) continue
    if (part.slice(0, eq).trim() === SESSION_COOKIE) return decodeURIComponent(part.slice(eq + 1).trim())
  }
  return null
}
