// Cancels the signed-in account's subscription. Idempotent: a repeat, or an account with nothing to cancel,
// returns success without calling the provider. The downgrade to Free comes from the state change this makes,
// and the provider's own cancel webhook confirms it.
import { apiError } from '../../utils/apiError'
import { requireUser } from '../../utils/auth'
import { billingRuntime, providerFor } from '../../utils/billingRuntime'
import { cancelSubscription } from '../../../utils/billing/service.ts'
import { ProviderUnsupported, UpstreamError } from '../../../utils/billing/gateway.ts'
import { isBillingProviderName } from '../../../utils/billing/registry.ts'

export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const rt = billingRuntime(event)
  if (!rt.store) throw apiError(503, 'billingUnavailable')

  const live = await rt.store.listCancelable(user.id, Date.now())
  // Nothing active to cancel: the service still clears a pending checkout, and calls no provider.
  const first = live[0]
  const provider = first ? (isBillingProviderName(first.provider) ? providerFor(rt, first.provider) : null) : null
  if (first && !provider) throw apiError(503, 'billingUnavailable')
  try {
    return await cancelSubscription({ db: rt.db, kv: rt.kv, store: rt.store, provider }, user)
  } catch (err) {
    if (err instanceof ProviderUnsupported) throw apiError(409, 'cancelUnsupported')
    if (err instanceof UpstreamError) throw apiError(502, 'billingUnavailable')
    throw err
  }
})
