// Provider webhooks. The body is verified by the provider adapter (signature or status lookup) before
// anything changes. A rejected event is 400 (the provider should not retry); a provider outage is 503
// so the provider retries later. Repeats are acknowledged and not applied twice.
import { createError, getRouterParam, readRawBody } from 'h3'
import { billingRuntime, providerFor } from '../../../utils/billingRuntime'
import { applyBillingEvent, ownerLookup } from '../../../../utils/billing/service.ts'
import { WebhookRejected } from '../../../../utils/billing/gateway.ts'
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
    verified = await provider.verifyWebhook({ headers, body }, ownerLookup(rt.kv, provider.id))
  } catch (err) {
    if (err instanceof WebhookRejected) throw createError({ statusCode: 400, statusMessage: 'Webhook rejected' })
    throw createError({ statusCode: 503, statusMessage: 'Verification unavailable' })
  }
  if (!verified) return { received: true, applied: false }
  const { applied } = await applyBillingEvent({ db: rt.db, kv: rt.kv, provider }, verified)
  return { received: true, applied }
})
