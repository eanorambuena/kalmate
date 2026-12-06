// Signed-in account for the current browser. The server cookie is the real session; this only
// mirrors `/api/auth/me` so the header and the guarded pages can show the right state.
import { DEFAULT_PLAN, parsePlan, type PlanId } from '../utils/billing/plans.ts'
import { usePlan } from './usePlan.ts'

export interface AccountUser { username: string; plan?: PlanId }

/** One check plus one retry: a transient network error must not decide the account. */
const CHECK_ATTEMPTS = 2

export function useAccount() {
  const user = useState<AccountUser | null>('account-user', () => null)

  // false until the first check settles, so pages can wait instead of flashing the signed-out prompt.
  const ready = useState<boolean>('account-ready', () => false)
  // True when the last check failed (after its retry). The last known account is kept while it lasts.
  const error = useState<boolean>('account-error', () => false)
  // The shared plan store. While signed in, the account's stored plan wins over the cookie claim.
  const planStore = usePlan()

  /**
   * Re-reads the session from the server and applies its plan. Signed in: the account's stored plan
   * replaces whatever the cookie or localStorage claimed. Signed out: the account plan is cleared and
   * the plan falls back to the signed-out claim, so a Pro state from an ended session never stays on
   * screen.
   *
   * A failed check (after one retry) never falls back to the cookie or localStorage claim. With a
   * known account it keeps that account and its plan; with none it stays Free and the pages keep
   * waiting (`ready` stays false) until a later check succeeds.
   */
  async function refresh() {
    let data: { user: AccountUser | null } | null = null
    for (let attempt = 0; attempt < CHECK_ATTEMPTS && data === null; attempt++) {
      try {
        data = await $fetch<{ user: AccountUser | null }>('/api/auth/me')
      } catch {
        data = null
      }
    }

    if (data === null) {
      error.value = true
      if (!ready.value) planStore.plan.value = DEFAULT_PLAN
      return
    }

    error.value = false
    const account = data.user ?? null
    // Clear the account before resolving the plan: syncFromStorage ignores the store while signed in.
    user.value = account
    if (account) {
      const accountPlan = parsePlan(account.plan)
      planStore.plan.value = accountPlan
      planStore.mirrorAccountPlan(accountPlan)
    } else {
      planStore.syncFromStorage()
    }
    ready.value = true
  }

  /** Signs out: the server ends the session; the plan goes back to Free even if the request fails. */
  async function logout() {
    try {
      await $fetch('/api/auth/logout', { method: 'POST' })
    } finally {
      user.value = null
      error.value = false
      planStore.resetToSignedOut()
    }
  }

  return { user, ready, error, refresh, logout }
}
