/**
 * Where the plan is persisted on the client. One key, `kalmate-plan` (the key used before this
 * store existed, so existing Pro users keep their plan), mirrored into a cookie of the same name so
 * the server renders the right plan and `getEntitlements` can read it. Pure helpers; `usePlan`
 * wires them up.
 */
import { parsePlan, type PlanId } from './plans.ts'

export const PLAN_STORAGE_KEY = 'kalmate-plan'
export const PLAN_COOKIE = 'kalmate-plan'
const COOKIE_MAX_AGE_S = 60 * 60 * 24 * 365

type StorageLike = Pick<Storage, 'getItem' | 'setItem'>

/**
 * The plan stored in localStorage, or null when nothing reliable is there: storage is missing,
 * blocked (private mode) or throws, or the key was never written. Null means "keep what you have"
 * (the cookie), never "downgrade to Free"; only an explicit stored value changes the plan.
 */
export function readStoredPlan(storage: StorageLike | null | undefined): PlanId | null {
  try {
    const raw = storage?.getItem(PLAN_STORAGE_KEY)
    return raw == null ? null : parsePlan(raw)
  } catch {
    return null
  }
}

/**
 * The plan on load. Precedence: the cookie is the source of truth (the server rendered from it and
 * every plan change writes it); localStorage only migrates users from before the cookie existed,
 * so it is read when there is no cookie. Blocked or empty storage (null) never downgrades.
 */
export function resolvePlan(cookie: PlanId | null, stored: PlanId | null): PlanId {
  return cookie ?? stored ?? parsePlan(null)
}

export function writeStoredPlan(storage: StorageLike | null | undefined, plan: PlanId): void {
  try {
    storage?.setItem(PLAN_STORAGE_KEY, plan)
  } catch {
    // Quota or blocked storage must not break the app; the in-memory store still updates.
  }
}

/** `document.cookie` assignment for the plan mirror; `secure` adds Secure (pass true on https). */
export function planCookie(plan: PlanId, secure = false): string {
  return `${PLAN_COOKIE}=${plan}; Path=/; Max-Age=${COOKIE_MAX_AGE_S}; SameSite=Lax${secure ? '; Secure' : ''}`
}

/** `Set-Cookie` value that expires the plan mirror (same name and path as planCookie). */
export function planCookieClearHeader(secure = false): string {
  return `${PLAN_COOKIE}=; Path=/; Max-Age=0; SameSite=Lax${secure ? '; Secure' : ''}`
}

/** Value of one cookie from a `Cookie` header (or `document.cookie`). */
export function readCookie(header: string | null | undefined, name: string): string | undefined {
  if (!header) return undefined
  for (const part of header.split(';')) {
    const i = part.indexOf('=')
    if (i < 0) continue
    if (part.slice(0, i).trim() !== name) continue
    const raw = part.slice(i + 1).trim()
    try {
      return decodeURIComponent(raw)
    } catch {
      return raw
    }
  }
  return undefined
}

/**
 * The plan for a `storage` event from another tab, or null when the event is not about the plan.
 * A cleared store (`key` null, from `localStorage.clear()`) or a removed key means Free.
 */
export function planFromStorageEvent(e: { key: string | null; newValue: string | null }): PlanId | null {
  if (e.key !== null && e.key !== PLAN_STORAGE_KEY) return null
  return parsePlan(e.key === null ? null : e.newValue)
}
