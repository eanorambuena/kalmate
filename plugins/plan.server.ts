/**
 * Resolves the account and plan for the request before the page renders, so SSR matches the
 * signed-in state: a Free account with a stale Pro cookie renders Free, and a Pro account never
 * flashes locked UI. With a valid session the kalmate-plan cookie is ignored entirely. Without one,
 * the cookie stays the signed-out display hint (see getEntitlements). The state keys are the ones
 * usePlan and useAccount use, so their factories find these values and the payload hydrates them.
 */
import type { PlanId } from '../utils/billing/plans.ts'
import { DEFAULT_PLAN } from '../utils/billing/plans.ts'
import type { AccountUser } from '../composables/useAccount.ts'
import { getEntitlements, resolveRequestAccount } from '../server/utils/entitlements.ts'

export default defineNuxtPlugin(async () => {
  if (!import.meta.server) return

  const event = useRequestEvent()
  let account: AccountUser | null = null
  let plan: PlanId = DEFAULT_PLAN
  try {
    const resolved = event ? await resolveRequestAccount(event) : null
    if (resolved) {
      account = { username: resolved.user.username, plan: resolved.plan }
      plan = resolved.plan
    } else if (event) {
      plan = getEntitlements(event).plan
    }
  } catch {
    // An unreadable session fails closed: signed out, Free, and no cookie claim.
    account = null
    plan = DEFAULT_PLAN
  }

  useState<AccountUser | null>('account-user', () => account)
  useState<boolean>('account-ready', () => true)
  useState<PlanId>('kalmate-plan', () => plan)
})
