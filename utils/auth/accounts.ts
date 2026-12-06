// Accounts and sessions, stored in KV:
//   user:<username>        -> StoredUser (password hash, never sent to the browser)
//   session:<sha256(token)> -> { userId, username, expires }  (the raw token only lives in the cookie)
// Nothing here reads the request; routes pass the cookie value in, so this module is testable.
import { hashPassword, randomToken, sha256Hex, verifyPassword, type PasswordRecord } from './crypto.ts'
import type { KvLike } from './kv.ts'
import { parsePlan, type PlanId } from '../billing/plans.ts'

export const SESSION_COOKIE = 'kalmate-session'
export const SESSION_TTL_SECONDS = 30 * 24 * 60 * 60
export const USERNAME_PATTERN = /^[a-z0-9_.-]{3,32}$/
export const PASSWORD_MIN = 8
export const PASSWORD_MAX = 128

export interface StoredUser extends PasswordRecord {
  id: string
  username: string
  createdAt: string
  /** Stored by the server only. No route sets it; a verified payment webhook will, via setUserPlan. */
  plan?: PlanId
}

export interface AccountUser {
  id: string
  username: string
}

export interface SessionRecord {
  userId: string
  username: string
  expires: number
}

export type AuthErrorCode = 'usernameInvalid' | 'passwordInvalid' | 'usernameTaken' | 'invalidCredentials'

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

export function userKey(username: string): string {
  return `user:${username}`
}

/** userId -> username, so a server-side caller holding only the id can find the account record. */
export function accountIndexKey(userId: string): string {
  return `account:${userId}`
}

export function sessionKey(tokenHash: string): string {
  return `session:${tokenHash}`
}

function newId(): string {
  return crypto.randomUUID()
}

export async function registerUser(kv: KvLike, rawUsername: unknown, rawPassword: unknown, now = new Date()): Promise<AccountUser> {
  const username = normalizeUsername(rawUsername)
  const password = checkPassword(rawPassword)
  if (await kv.get(userKey(username))) throw new AuthError('usernameTaken')
  const record = await hashPassword(password)
  // Plan is always 'free' at signup: the request body is never read for it.
  const user: StoredUser = { id: newId(), username, ...record, createdAt: now.toISOString(), plan: 'free' }
  await kv.put(userKey(username), JSON.stringify(user))
  await kv.put(accountIndexKey(user.id), username)
  return { id: user.id, username }
}

/**
 * Checks the credentials. Unknown users still run one PBKDF2 round so response time does not reveal
 * which usernames exist. Every failure is the same error.
 */
export async function authenticate(kv: KvLike, rawUsername: unknown, rawPassword: unknown): Promise<AccountUser> {
  const password = typeof rawPassword === 'string' ? rawPassword : ''
  let username: string | null = null
  try { username = normalizeUsername(rawUsername) } catch { username = null }
  const raw = username ? await kv.get(userKey(username)) : null
  if (!raw) {
    await hashPassword(password || 'x')
    throw new AuthError('invalidCredentials')
  }
  const user = JSON.parse(raw) as StoredUser
  const ok = await verifyPassword(password, user)
  if (!ok) throw new AuthError('invalidCredentials')
  return { id: user.id, username: user.username }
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

async function readUser(kv: KvLike, username: string): Promise<StoredUser | null> {
  const raw = await kv.get(userKey(username))
  return raw ? JSON.parse(raw) as StoredUser : null
}

/** The stored plan for a signed-in account. Records without a plan are free. */
export async function accountPlanFor(kv: KvLike, account: AccountUser): Promise<PlanId> {
  const user = await readUser(kv, account.username)
  return user && user.id === account.id ? parsePlan(user.plan ?? 'free') : 'free'
}

/**
 * Server-side only: sets an account's plan. Not reachable from any route. Call it from a verified
 * payment webhook (signature checked) once a provider exists. Throws when the user does not exist.
 */
export async function setUserPlan(kv: KvLike, userId: string, plan: PlanId): Promise<void> {
  const username = await kv.get(accountIndexKey(userId))
  const user = username ? await readUser(kv, username) : null
  if (!user) throw new Error('setUserPlan: unknown user')
  if (parsePlan(plan) !== plan) throw new Error('setUserPlan: unknown plan')
  user.plan = plan
  await kv.put(userKey(user.username), JSON.stringify(user))
}
