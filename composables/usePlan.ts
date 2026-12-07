import { computed } from 'vue'
import { canUse, canUseNode, canUseTemplate, lockedNodeTypes, type Feature, type PlanId } from '../utils/billing/plans.ts'

/** Same key and factory as useAccount's user state, so either composable can create it first. */
const ACCOUNT_KEY = 'account-user'

/**
 * The current plan. It comes only from the signed-in account on the server (`/api/auth/me`, mirrored
 * into the account state by useAccount). Nothing on the client decides it: no cookie, no localStorage,
 * no header. Signed out means Free.
 */
export function usePlan() {
  const account = useState<{ username: string; plan?: PlanId } | null>(ACCOUNT_KEY, () => null)
  const plan = computed<PlanId>(() => (account.value?.plan === 'pro' ? 'pro' : 'free'))
  const isPro = computed(() => plan.value === 'pro')

  return {
    plan,
    isPro,
    can: (feature: Feature) => canUse(plan.value, feature),
    canUseNode: (type: string) => canUseNode(plan.value, type),
    canUseTemplate: (id: string) => canUseTemplate(plan.value, id),
    lockedNodeTypes: (types: Iterable<string>) => lockedNodeTypes(plan.value, types),
  }
}
