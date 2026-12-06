// Signed-in account for the current browser. The server cookie is the real session; this only
// mirrors `/api/auth/me` so the header and the guarded pages can show the right state.
import { parsePlan, type PlanId } from '../utils/billing/plans.ts'

export interface AccountUser { username: string; plan?: PlanId }

export function useAccount() {
  const user = useState<AccountUser | null>('account-user', () => null)

  // null until the first check finishes, so pages can wait instead of flashing the signed-out prompt.
  // Plan changes flow through usePlan (planStore), which this composable keeps in step with /api/auth/me.
  const ready = useState<boolean>('account-ready', () => false)
  // The shared plan store. While signed in, the account's stored plan wins over the cookie claim.
  const planStore = usePlan()

  /**
   * Re-reads the session from the server and applies its plan. Signed in: the account's stored plan
   * replaces whatever the cookie or localStorage claimed. Signed out (or the check failed): the
   * account plan is cleared and the plan falls back to the signed-out claim, so a Pro state from an
   * ended session never stays on screen.
   */
  async function refresh() {
    let account: AccountUser | null = null
    try {
      const data = await $fetch<{ user: AccountUser | null }>('/api/auth/me')
      account = data.user ?? null
    } catch {
      account = null
    }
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

  async function logout() {
    try {
      await $fetch('/api/auth/logout', { method: 'POST' })
    } finally {
      user.value = null
      // Back to the signed-out plan (cookie or localStorage claim).
      planStore.syncFromStorage()
    }
  }

  return { user, ready, refresh, logout }
}
