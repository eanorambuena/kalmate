// Cancels the signed-in account's subscription. Idempotent: a repeat, or an account with nothing to
// cancel, returns success without calling the provider. The downgrade to Free comes from the webhook.
import { apiError } from '../../utils/apiError'
import { requireUser } from '../../utils/auth'
import { billingRuntime, providerFor } from '../../utils/billingRuntime'
import { cancelSubscription } from '../../../utils/billing/service.ts'
import { ProviderUnsupported } from '../../../utils/billing/gateway.ts'
import { isBillingProviderName } from '../../../utils/billing/registry.ts'

export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const rt = billingRuntime(event)
  const sub = await rt.store.getSub(user.id)
  if (!sub || !isBillingProviderName(sub.provider)) return { status: 'noop' }

  const provider = providerFor(rt, sub.provider)
  if (!provider) throw apiError(503, 'billingUnavailable')
  try {
    return await cancelSubscription({ db: rt.db, kv: rt.kv, store: rt.store, provider }, user)
  } catch (err) {
    if (err instanceof ProviderUnsupported) throw apiError(409, 'cancelUnsupported')
    throw err
  }
})
