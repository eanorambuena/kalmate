/**
 * Where the plan is persisted on the client. One key, `kalmate-plan` (the key used before this
 * store existed, so existing Pro users keep their plan), mirrored into a cookie of the same name so
 * the server renders the right plan and `getEntitlements` can read it. Pure helpers; `usePlan`
 * wires them up.
 */
import { parsePlan, type PlanId } from './plans.ts'

export const PLAN_STORAGE_KEY = 'kalmate-plan'
export const PLAN_COOKIE = 'kalmate-plan'
const COOKIE_MAX_AGE_S = 60 * 60 * 24 * 365 * 5

type StorageLike = Pick<Storage, 'getItem' | 'setItem'>

export function readStoredPlan(storage: StorageLike | null | undefined): PlanId {
  try {
    return parsePlan(storage?.getItem(PLAN_STORAGE_KEY))
  } catch {
    return parsePlan(null) // private mode or blocked storage
  }
}

export function writeStoredPlan(storage: StorageLike | null | undefined, plan: PlanId): void {
  try {
    storage?.setItem(PLAN_STORAGE_KEY, plan)
  } catch {
    // Quota or blocked storage must not break the app; the in-memory store still updates.
  }
}

/** `document.cookie` assignment for the plan mirror. */
export function planCookie(plan: PlanId): string {
  return `${PLAN_COOKIE}=${plan}; Path=/; Max-Age=${COOKIE_MAX_AGE_S}; SameSite=Lax`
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
