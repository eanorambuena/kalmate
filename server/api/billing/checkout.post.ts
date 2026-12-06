// Starts a Pro checkout for the signed-in account. The server creates it; the client only names the
// provider. Repeats return the same pending checkout, and an account that is already Pro gets 409.
import { apiError } from '../../utils/apiError'
import { requireUser } from '../../utils/auth'
import { billingRuntime, providerFor } from '../../utils/billingRuntime'
import { startCheckout } from '../../../utils/billing/service.ts'
import { isBillingProviderName } from '../../../utils/billing/registry.ts'

export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const body = await readBody(event).catch(() => null)
  if (!isBillingProviderName(body?.provider)) throw apiError(400, 'billingProviderInvalid')

  const rt = billingRuntime(event)
  const provider = providerFor(rt, body.provider)
  if (!provider) throw apiError(503, 'billingUnavailable')

  const outcome = await startCheckout({ db: rt.db, kv: rt.kv, provider }, user)
  if (outcome.status === 'alreadyPro') throw apiError(409, 'alreadyPro')
  return { url: outcome.url, status: outcome.status }
})
