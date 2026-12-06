/**
 * Resolves the account and plan for the request before the page renders, so SSR matches the
 * signed-in state: a valid session decides the plan, and a signed-out request renders Free (the
 * cookie is an unverified claim and is settled on the client after hydration). The state keys are
 * the ones usePlan and useAccount use, so their factories find these values and the payload hydrates them.
 */
import { appendResponseHeader, setResponseHeader } from 'h3'
import type { AccountUser } from '../composables/useAccount.ts'
import { resolveRequestAccount } from '../server/utils/entitlements.ts'
import { applyAccountCacheHeaders, resolveSsrAccount } from '../server/utils/ssrAccount.ts'
import type { PlanId } from '../utils/billing/plans.ts'

export default defineNuxtPlugin(async () => {
  if (!import.meta.server) return

  const event = useRequestEvent()
  const state = await resolveSsrAccount(() => (event ? resolveRequestAccount(event) : Promise.resolve(null)))

  // The payload embeds the account, so the HTML is per-user and must never be shared-cached.
  if (event) {
    applyAccountCacheHeaders({
      set: (name, value) => setResponseHeader(event, name, value),
      append: (name, value) => appendResponseHeader(event, name, value),
    })
  }

  useState<AccountUser | null>('account-user', () => state.account)
  useState<boolean>('account-ready', () => state.ready)
  useState<boolean>('account-error', () => state.error)
  useState<PlanId>('kalmate-plan', () => state.plan)
})
