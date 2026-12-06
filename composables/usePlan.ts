import { computed } from 'vue'
import { canUse, canUseNode, canUseTemplate, DEFAULT_PLAN, lockedNodeTypes, parsePlan, type Feature, type PlanId } from '../utils/billing/plans.ts'
import {
  PLAN_COOKIE,
  planCookie,
  planFromStorageEvent,
  readCookie,
  readStoredPlan,
  resolvePlan,
  writeStoredPlan,
} from '../utils/billing/planStorage.ts'

const STATE_KEY = 'kalmate-plan'
/** Same key and factory as useAccount's user state, so either composable can create it first. */
const ACCOUNT_KEY = 'account-user'

function accountState() {
  return useState<{ username: string; plan?: PlanId } | null>(ACCOUNT_KEY, () => null)
}

/** True in the browser (and in tests that stub a browser). Not import.meta.client, so plain Node can run this. */
function isBrowser(): boolean {
  return typeof window !== 'undefined' && typeof document !== 'undefined'
}

function writeCookie(plan: PlanId) {
  document.cookie = planCookie(plan, location.protocol === 'https:')
}

function localStore(): Storage | null {
  try {
    return window.localStorage
  } catch {
    return null
  }
}

/**
 * The current plan: one shared, reactive store for the whole app.
 *
 * SSR: the server renders the plan from the `kalmate-plan` cookie, so a Pro user gets Pro HTML and
 * hydration matches. `plugins/plan.client.ts` then reads localStorage after the app has mounted
 * (users from before the cookie existed only have localStorage) and listens for changes from other
 * tabs, so the UI updates without a hydration mismatch.
 */
export function usePlan() {
  const plan = useState<PlanId>(STATE_KEY, () => {
    if (import.meta.server) {
      const header = useRequestHeaders(['cookie']).cookie
      return parsePlan(readCookie(header, PLAN_COOKIE))
    }
    return parsePlan(readCookie(document.cookie, PLAN_COOKIE))
  })

  const signedIn = () => accountState().value != null
  // Same keys as useAccount. A claim is only applied once the account check has settled without error.
  const accountReady = useState<boolean>('account-ready', () => false)
  const accountError = useState<boolean>('account-error', () => false)
  const claimTrusted = () => accountReady.value && !accountError.value && !signedIn()

  /**
   * Changes the plan here, in localStorage and in the cookie (other tabs follow via `storage`).
   * Signed in: the account's stored plan is the only truth, so a local change is ignored.
   */
  function setPlan(next: PlanId) {
    if (signedIn()) return
    plan.value = next
    if (isBrowser()) {
      writeStoredPlan(localStore(), next)
      writeCookie(next)
    }
  }

  /**
   * Sign-out: the plan goes back to Free in memory, in localStorage and in the cookie, so no Pro
   * claim survives the session. The server clears its own copy of the cookie on logout.
   */
  function resetToSignedOut() {
    plan.value = DEFAULT_PLAN
    if (isBrowser()) {
      writeStoredPlan(localStore(), DEFAULT_PLAN)
      writeCookie(DEFAULT_PLAN)
    }
  }

  /**
   * Settles the plan from cookie and localStorage (client only, after hydration; see resolvePlan).
   * Skipped while the account state is unknown (not ready, or the last check failed): the claim is
   * unverified and must not show Pro when the session could not be checked.
   */
  function syncFromStorage() {
    if (!isBrowser() || !claimTrusted()) return
    const store = localStore()
    const raw = readCookie(document.cookie, PLAN_COOKIE)
    const cookie = raw === undefined ? null : parsePlan(raw)
    const stored = readStoredPlan(store)
    const next = resolvePlan(cookie, stored)
    if (next !== plan.value) plan.value = next
    if (stored !== next) writeStoredPlan(store, next)
    writeCookie(next) // refreshes Max-Age and Secure
  }

  /** Applies a `storage` event from another tab. */
  function onStorage(e: StorageEvent) {
    if (!claimTrusted()) return
    const next = planFromStorageEvent(e)
    if (next && next !== plan.value) {
      plan.value = next
      writeCookie(next)
    }
  }

  const isPro = computed(() => plan.value === 'pro')

  /**
   * Signed in: overwrites the cookie with the account's plan, so the mirror never claims a plan the
   * session does not have. The server ignores the cookie while a session exists; this keeps it honest
   * for the signed-out view after sign-out.
   */
  function mirrorAccountPlan(next: PlanId) {
    if (isBrowser()) writeCookie(next)
  }

  return {
    plan,
    isPro,
    setPlan,
    mirrorAccountPlan,
    resetToSignedOut,
    syncFromStorage,
    onStorage,
    can: (feature: Feature) => canUse(plan.value, feature),
    canUseNode: (type: string) => canUseNode(plan.value, type),
    canUseTemplate: (id: string) => canUseTemplate(plan.value, id),
    lockedNodeTypes: (types: Iterable<string>) => lockedNodeTypes(plan.value, types),
  }
}
