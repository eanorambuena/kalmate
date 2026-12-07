// Starts a Pro checkout for the signed-in account. The server creates it; the client names the provider and,
// for Flow, the payer's email. Repeats return the same pending checkout, and an account that is already Pro
// gets 409. See docs/billing.md for the request body and status codes.
import { createError } from 'h3'
import { apiError } from '../../utils/apiError'
import { requireUser } from '../../utils/auth'
import { billingRuntime, providerFor } from '../../utils/billingRuntime'
import { CheckoutInProgress, ProviderFailed, startCheckout } from '../../../utils/billing/service.ts'
import { parseCheckoutInput } from '../../../utils/billing/checkoutInput.ts'
import { recordStep } from '../../../utils/metrics/funnel.ts'

// Codes outside the engine error table (no translations yet) carry a stable `data.code` in English.
const coded = (statusCode: number, code: string, statusMessage: string) =>
  createError({ statusCode, statusMessage, data: { code } })

export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const body = await readBody(event).catch(() => null)
  const input = parseCheckoutInput(body)
  if (!input.ok) {
    if (input.error === 'billingProviderInvalid') throw apiError(400, 'billingProviderInvalid')
    throw coded(400, 'billingEmailInvalid', 'Flow needs a valid payer email')
  }

  const rt = billingRuntime(event)
  const provider = providerFor(rt, input.provider)
  if (!provider || !rt.store) throw apiError(503, 'billingUnavailable')

  try {
    const outcome = await startCheckout({ db: rt.db, kv: rt.kv, store: rt.store, provider }, user, 'pro', input.email)
    if (outcome.status === 'alreadyPro') throw apiError(409, 'alreadyPro')
    if (outcome.status === 'created') await recordStep(rt.kv, 'checkout_started')
    return { url: outcome.url, status: outcome.status }
  } catch (err) {
    if (err instanceof CheckoutInProgress) throw coded(409, 'checkoutInProgress', 'A checkout is already being created; retry shortly')
    if (err instanceof ProviderFailed) throw apiError(502, 'billingUnavailable')
    throw err
  }
})
