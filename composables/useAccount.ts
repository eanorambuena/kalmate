// Signed-in account for the current browser. The server cookie is the real session; this only
// mirrors `/api/auth/me` so the header and the guarded pages can show the right state.
// The plan is derived from this account by usePlan; no local value can change it.
import type { PlanId } from '../utils/billing/plans.ts'

/** trialEndsAt (ms) is set only while a free Pro trial runs; the plan then reads 'pro'. */
export interface AccountUser { username: string; plan?: PlanId; trialEndsAt?: number | null }

/** One check plus one retry: a transient network error must not decide the account. */
const CHECK_ATTEMPTS = 2

// Bumped by logout. Module-level: one browser has one session, so every caller shares the counter.
let generation = 0

function httpStatus(err: unknown): number | undefined {
  const e = err as { statusCode?: number; status?: number; response?: { status?: number } } | null
  return e?.statusCode ?? e?.status ?? e?.response?.status
}

export function useAccount() {
  const user = useState<AccountUser | null>('account-user', () => null)

  // false until the first check settles, so pages can wait instead of flashing the signed-out prompt.
  const ready = useState<boolean>('account-ready', () => false)
  // True when the last check failed (after its retry). The last known account is kept while it lasts.
  const error = useState<boolean>('account-error', () => false)

  /**
   * Re-reads the session from the server. An expired or invalid session (401) signs the user out.
   * A network error is retried once; if it still fails, the last known account is kept and `error`
   * is set. A check that started before a logout is dropped, so it cannot sign the account back in.
   */
  async function refresh() {
    const started = generation
    let data: { user: AccountUser | null } | null = null
    let failed = false
    for (let attempt = 0; attempt < CHECK_ATTEMPTS && started === generation; attempt++) {
      try {
        data = await $fetch<{ user: AccountUser | null }>('/api/auth/me')
        failed = false
        break
      } catch (err) {
        if (httpStatus(err) === 401) {
          data = { user: null }
          failed = false
          break
        }
        failed = true
      }
    }
    // A logout ran while this check was in flight: its answer describes the old session, so drop it.
    if (started !== generation) return

    if (failed || data === null) {
      error.value = true
      ready.value = true
      return
    }
    error.value = false
    user.value = data.user ?? null
    ready.value = true
  }

  /**
   * Signs out: the server ends the session, and the account (so the plan) is cleared even if the
   * request fails. A failed request is not rethrown. Bumps the generation so an in-flight refresh
   * cannot restore the account.
   */
  async function logout() {
    generation++
    try {
      await $fetch('/api/auth/logout', { method: 'POST' })
    } catch {
      // The local reset below still applies.
    } finally {
      user.value = null
      error.value = false
    }
  }

  return { user, ready, error, refresh, logout }
}
