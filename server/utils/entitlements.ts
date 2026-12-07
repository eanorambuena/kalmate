/**
 * What the caller of an API route is entitled to.
 *
 * NOT TRUSTED YET: the plan comes from the `kalmate-plan` cookie (or the `x-kalmate-plan` header),
 * which the client store mirrors from localStorage. Anyone can set it. Until a real payment
 * provider exists, use this only for convenience (e.g. tailoring responses), never to protect
 * something that costs money. When a provider is added, this is the one place to verify the
 * subscription (signed session, provider lookup) instead of reading the claim.
 *
 * What a real payment provider needs (none of this exists yet):
 * - A server route that starts checkout (creates the provider session for the user and method) so
 *   the client never decides the price or the result. `PaymentProvider.activate` then returns
 *   `pending` until the server confirms.
 * - A webhook route that verifies the provider's signature and records the subscription, or a
 *   signed session cookie (HMAC with a server secret, httpOnly) issued after verification. Only
 *   then may `verified` be true; the plain `kalmate-plan` cookie stays a display hint.
 * - Re-checking entitlements on every protected route (e.g. AI generation) from that record.
 *
 * Caching: pages are rendered from the plan cookie, so any SSR or edge cache (Cloudflare) must vary
 * on `kalmate-plan` (or bypass the cache when the cookie is set). Otherwise a Pro page can be served
 * to a Free visitor and the other way round.
 */
import { canUse, parsePlan, type Feature, type PlanId } from '../../utils/billing/plans.ts'
import { PLAN_COOKIE, readCookie } from '../../utils/billing/planStorage.ts'
import { kvFor } from '../../utils/auth/kv.ts'
import { accountPlanFor, lookupSession, readSessionCookie, type AccountUser } from '../../utils/auth/accounts.ts'
import { accountDbFor } from '../../utils/auth/users.ts'

async function sessionAccount(event: any): Promise<AccountUser | null> {
  const token = readSessionCookie(header(event, 'cookie'))
  return lookupSession(kvFor(event.context?.cloudflare?.env), token)
}

export const PLAN_HEADER = 'x-kalmate-plan'

export interface Entitlements {
  plan: PlanId
  /**
   * Where the plan came from. `account` is the plan stored on a signed-in account (server-side
   * record, verified by the session). The cookie, header and default sources are signed-out
   * visitors only and are never trusted.
   */
  source: 'account' | 'cookie' | 'header' | 'default'
  verified: boolean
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

/** Entitlements for a signed-out visitor, from the plan claim (cookie or header). Not trusted. */
export function getEntitlements(event: EntitlementsEvent): Entitlements {
  const claimedHeader = header(event, PLAN_HEADER)
  const claimedCookie = readCookie(header(event, 'cookie'), PLAN_COOKIE)
  const source = claimedHeader ? 'header' : claimedCookie ? 'cookie' : 'default'
  const plan = parsePlan(claimedHeader ?? claimedCookie)
  return { plan, source, verified: false, can: feature => canUse(plan, feature) }
}

/** Entitlements from a signed-in account's stored plan. The session is the verification. */
export function entitlementsForAccount(plan: PlanId): Entitlements {
  return { plan, source: 'account', verified: true, can: feature => canUse(plan, feature) }
}

/**
 * Entitlements for a request: the account's stored plan when a valid session cookie exists,
 * otherwise the signed-out claim above. Routes that gate paid features should use this one.
 */
export async function getRequestEntitlements(event: any): Promise<Entitlements> {
  const resolved = await resolveRequestAccount(event)
  if (resolved) return entitlementsForAccount(resolved.plan)
  return getEntitlements(event)
}

/**
 * The signed-in account for a request and its stored plan, or null for a signed-out caller. The
 * plan cookie is never consulted here: a valid session decides the plan, whatever the cookie says.
 * Used by `getRequestEntitlements` and by the SSR plugin that seeds the client state.
 */
export async function resolveRequestAccount(event: any): Promise<{ user: AccountUser; plan: PlanId } | null> {
  const account = await sessionAccount(event)
  if (!account) return null
  return { user: account, plan: await accountPlanFor(accountDbFor(event.context?.cloudflare?.env), account) }
}
