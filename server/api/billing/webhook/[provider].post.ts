// Provider webhooks. The body is verified by the provider adapter (signature or status lookup) before
// anything changes. Status codes:
//  - 400: malformed body or failed verification. The provider should not retry it.
//  - 502: verification could not finish because an upstream call failed. The provider should retry.
//  - 503: this provider is not configured. Nothing else uses 503.
// Repeats are acknowledged and not applied twice.
import { createError, getRouterParam, readRawBody } from 'h3'
import { billingRuntime, providerFor } from '../../../utils/billingRuntime'
import { applyBillingEvent, ownerLookup } from '../../../../utils/billing/service.ts'
import { webhookErrorStatus } from '../../../../utils/billing/gateway.ts'
import { isBillingProviderName } from '../../../../utils/billing/registry.ts'

const MAX_BODY = 64 * 1024

export default defineEventHandler(async (event) => {
  const name = getRouterParam(event, 'provider')
  if (!isBillingProviderName(name)) throw createError({ statusCode: 404, statusMessage: 'Unknown provider' })

  const rt = billingRuntime(event)
  const provider = providerFor(rt, name)
  if (!provider) throw createError({ statusCode: 503, statusMessage: 'Billing is not configured' })

  const body = (await readRawBody(event, 'utf8')) ?? ''
  if (body.length > MAX_BODY) throw createError({ statusCode: 413, statusMessage: 'Payload too large' })

  const rawHeaders = event.node?.req?.headers ?? {}
  const headers: Record<string, string | undefined> = {}
  for (const [k, v] of Object.entries(rawHeaders)) headers[k.toLowerCase()] = Array.isArray(v) ? v.join(',') : v

  let verified
  try {
    verified = await provider.verifyWebhook({ headers, body }, ownerLookup(rt.store, provider.id))
  } catch (err) {
    const statusCode = webhookErrorStatus(err)
    throw createError({ statusCode, statusMessage: statusCode === 400 ? 'Webhook rejected' : 'Verification unavailable' })
  }
  if (!verified) return { received: true, applied: false }
  const { applied } = await applyBillingEvent({ db: rt.db, kv: rt.kv, store: rt.store, provider }, verified)
  return { received: true, applied }
})
