/**
 * What the caller of an API route is entitled to.
 *
 * The plan comes only from the signed-in account: a valid session cookie resolves to an account whose
 * stored plan is read from the server. A signed-out caller is always Free. No cookie or header a client
 * sends can make a plan Pro (`kalmate-plan` and `x-kalmate-plan` were trusted before and are not any more).
 *
 * The pipeline routes resolve the plan through `sessionPlan` (server/utils/pipelineRun.ts) and SSR through
 * `resolveRequestAccount`. A paid Pro is set only by a verified provider webhook (see docs/billing.md); the
 * free trial (utils/billing/trial.ts) also serves Pro for its 14 days.
 */
import type { H3EventContext } from 'h3'
import { canUse, type Feature, type PlanId } from '../../utils/billing/plans.ts'
import { kvFor } from '../../utils/auth/kv.ts'
import { effectivePlan } from '../../utils/billing/trial.ts'
import { accountPlanFor, lookupSession, readSessionCookie, type AccountUser } from '../../utils/auth/accounts.ts'
import { accountDbFor } from '../../utils/auth/users.ts'

async function sessionAccount(event: RequestEvent): Promise<AccountUser | null> {
  const token = readSessionCookie(header(event, 'cookie'))
  return lookupSession(kvFor(event.context?.cloudflare?.env), token)
}

export interface Entitlements {
  plan: PlanId
  /** `account`: the plan stored on a signed-in account, read from the server. `default`: signed out, Free. */
  source: 'account' | 'default'
  /** True only when the plan came from a verified session and the server's account record. */
  verified: boolean
  can: (feature: Feature) => boolean
}

type HeaderSource = { get(name: string): string | null | undefined }
/** An h3 event as far as session lookup needs it: headers plus the Cloudflare env. */
type RequestEvent = EntitlementsEvent & { context?: { cloudflare?: { env?: any } } | H3EventContext }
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

/**
 * Entitlements for a signed-out caller. Always Free: cookies and headers are set by the client and
 * are never a plan claim. The request's own event is read only so the signature matches the callers.
 */
export function getEntitlements(_event: EntitlementsEvent): Entitlements {
  const plan: PlanId = 'free'
  return { plan, source: 'default', verified: false, can: feature => canUse(plan, feature) }
}

/** Entitlements from a signed-in account's stored plan. The session is the verification. */
export function entitlementsForAccount(plan: PlanId): Entitlements {
  return { plan, source: 'account', verified: true, can: feature => canUse(plan, feature) }
}

/**
 * Entitlements for a request: the account's stored plan when a valid session cookie exists,
 * otherwise Free. No route calls it today (see the header); the tests use it to check the gate.
 */
export async function getRequestEntitlements(event: RequestEvent): Promise<Entitlements> {
  const resolved = await resolveRequestAccount(event)
  if (resolved) return entitlementsForAccount(resolved.plan)
  return getEntitlements(event)
}

/**
 * The signed-in account for a request and its stored plan, or null for a signed-out caller. The
 * plan cookie is never consulted here: a valid session decides the plan, whatever the cookie says.
 * Used by `getRequestEntitlements` and by the SSR plugin that seeds the client state.
 */
export async function resolveRequestAccount(event: RequestEvent): Promise<{ user: AccountUser; plan: PlanId; trialEndsAt: number | null } | null> {
  const account = await sessionAccount(event)
  if (!account) return null
  const env = event.context?.cloudflare?.env
  const paid = await accountPlanFor(accountDbFor(env), account)
  const { plan, trialEndsAt } = await effectivePlan(paid, kvFor(env), account.id)
  return { user: account, plan, trialEndsAt }
}
