// Signed-in account for the current browser. The server cookie is the real session; this only
// mirrors `/api/auth/me` so the header and the guarded pages can show the right state.
import type { PlanId } from '../utils/billing/plans.ts'

export interface AccountUser { username: string; plan?: PlanId }

export function useAccount() {
  const user = useState<AccountUser | null>('account-user', () => null)

  // null until the first check finishes, so pages can wait instead of flashing the signed-out prompt.
  const ready = useState<boolean>('account-ready', () => false)

  async function refresh() {
    try {
      const data = await $fetch<{ user: AccountUser | null }>('/api/auth/me')
      // The plan is read from this account by usePlan; no local value can change it.
      user.value = data.user
    } catch (err) {
      // Only an expired or invalid session signs the user out. A network error keeps the last known state.
      const e = err as { statusCode?: number; status?: number; response?: { status?: number } } | null
      if ((e?.statusCode ?? e?.status ?? e?.response?.status) === 401) user.value = null
    } finally {
      ready.value = true
    }
  }

  async function logout() {
    try {
      await $fetch('/api/auth/logout', { method: 'POST' })
    } finally {
      // Signed out means Free: usePlan derives the plan from the account, so clearing it is enough.
      user.value = null
    }
  }

  return { user, ready, refresh, logout }
}
