/**
 * What the caller of an API route is entitled to.
 *
 * NOT TRUSTED YET: the plan comes from the `kalmate-plan` cookie (or the `x-kalmate-plan` header),
 * which the client store mirrors from localStorage. Anyone can set it. Until a real payment
 * provider exists, use this only for convenience (e.g. tailoring responses), never to protect
 * something that costs money. When a provider is added, this is the one place to verify the
 * subscription (signed session, provider lookup) instead of reading the claim.
 */
import { canUse, parsePlan, type Feature, type PlanId } from '../../utils/billing/plans.ts'
import { PLAN_COOKIE, readCookie } from '../../utils/billing/planStorage.ts'

export const PLAN_HEADER = 'x-kalmate-plan'

export interface Entitlements {
  plan: PlanId
  /** Where the plan came from. Only `verified` (not produced yet) may be trusted. */
  source: 'cookie' | 'header' | 'default'
  verified: false
  can: (feature: Feature) => boolean
}

type HeaderSource = { get(name: string): string | null | undefined }
/** The part of an h3 event this needs, so it works with plain objects in tests. */
export type EntitlementsEvent = {
  headers?: HeaderSource
  node?: { req?: { headers?: Record<string, string | string[] | undefined> } }
}

function header(event: EntitlementsEvent, name: string): string | undefined {
  const fromHeaders = event.headers?.get(name)
  if (fromHeaders != null) return fromHeaders
  const raw = event.node?.req?.headers?.[name]
  return Array.isArray(raw) ? raw.join('; ') : raw
}

export function getEntitlements(event: EntitlementsEvent): Entitlements {
  const claimedHeader = header(event, PLAN_HEADER)
  const claimedCookie = readCookie(header(event, 'cookie'), PLAN_COOKIE)
  const source = claimedHeader ? 'header' : claimedCookie ? 'cookie' : 'default'
  const plan = parsePlan(claimedHeader ?? claimedCookie)
  return { plan, source, verified: false, can: feature => canUse(plan, feature) }
}
