// Signed-in account for the current browser. The server cookie is the real session; this only
// mirrors `/api/auth/me` so the header and the guarded pages can show the right state.
import type { PlanId } from '../utils/billing/plans.ts'

export interface AccountUser { username: string; plan?: PlanId }

export function useAccount() {
  const user = useState<AccountUser | null>('account-user', () => null)

  // null until the first check finishes, so pages can wait instead of flashing the signed-out prompt.
  const ready = useState<boolean>('account-ready', () => false)
  // The shared plan store. While signed in, the account's stored plan wins over the cookie claim.
  const planStore = usePlan()

  async function refresh() {
    try {
      const data = await $fetch<{ user: AccountUser | null }>('/api/auth/me')
      user.value = data.user
      if (data.user?.plan) planStore.plan.value = data.user.plan
    } catch {
      user.value = null
    } finally {
      ready.value = true
    }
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
