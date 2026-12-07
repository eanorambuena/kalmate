/**
 * The account state the SSR plugin seeds into the page. Pure, so tests run it with fakes.
 *
 * - A valid session decides the account and its stored plan.
 * - No session: signed out and Free. The `kalmate-plan` cookie is an unverified claim, so SSR never
 *   renders Pro from it; the client settles the claim after hydration (usePlan.syncFromStorage).
 * - Resolution throws (for example the KV store is down): not ready and an error flag, so the client
 *   retries `/api/auth/me` instead of rendering the signed-out prompt. Still Free, never the claim.
 */
import { DEFAULT_PLAN, type PlanId } from '../../utils/billing/plans.ts'
import type { AccountUser } from '../../composables/useAccount.ts'

export interface SsrAccountState {
  account: AccountUser | null
  plan: PlanId
  ready: boolean
  error: boolean
}

export async function resolveSsrAccount(
  resolve: () => Promise<{ user: AccountUser; plan: PlanId; trialEndsAt?: number | null } | null>,
): Promise<SsrAccountState> {
  try {
    const resolved = await resolve()
    if (!resolved) return { account: null, plan: DEFAULT_PLAN, ready: true, error: false }
    return {
      account: { username: resolved.user.username, plan: resolved.plan, trialEndsAt: resolved.trialEndsAt ?? null },
      plan: resolved.plan,
      ready: true,
      error: false,
    }
  } catch {
    return { account: null, plan: DEFAULT_PLAN, ready: false, error: true }
  }
}

/**
 * Headers for every SSR response that embeds account data: no shared cache may store it, and any
 * cache that does must key on the cookie. Applied through the caller's header setters.
 */
export function applyAccountCacheHeaders(headers: {
  set(name: string, value: string): void
  append(name: string, value: string): void
}): void {
  headers.set('Cache-Control', 'private, no-store')
  headers.append('Vary', 'Cookie')
}
