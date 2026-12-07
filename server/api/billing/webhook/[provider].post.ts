// Provider webhooks. The body is verified by the provider adapter (signature or status lookup) before anything
// changes. Status codes:
//  - 400: a definite rejection (malformed body, bad signature, unknown or mismatched account). Do not retry.
//  - 413: body over 64 KB (refused before the body is read in full).
//  - 429: too many deliveries from one address.
//  - 502: verification could not finish because an upstream call failed (non-2xx, timeout, network). Retry.
//  - 503: this provider or the billing store is not configured. Nothing else uses 503.
// Repeats are acknowledged and not applied twice.
import { createError, getHeader, getRouterParam, readRawBody } from 'h3'
import { billingRuntime, providerFor } from '../../../utils/billingRuntime'
import { applyBillingEvent, ownerLookup } from '../../../../utils/billing/service.ts'
import { webhookErrorStatus } from '../../../../utils/billing/gateway.ts'
import { isBillingProviderName } from '../../../../utils/billing/registry.ts'
import { readLimitedBody, BodyTooLarge } from '../../../../utils/billing/bodyLimit.ts'
import { createRateLimiter } from '../../../../utils/auth/rateLimit.ts'
import { clientIp } from '../../../utils/auth'
import { recordStep } from '../../../../utils/metrics/funnel.ts'

const MAX_BODY = 64 * 1024
/** Per address: 120 deliveries a minute. Providers send far fewer; this only stops floods. */
const deliveries = createRateLimiter({ max: 120, windowMs: 60 * 1000 })

export default defineEventHandler(async (event) => {
  const name = getRouterParam(event, 'provider')
  if (!isBillingProviderName(name)) throw createError({ statusCode: 404, statusMessage: 'Unknown provider' })

  const limit = deliveries.hit(`webhook:${name}:${clientIp(event)}`)
  if (!limit.allowed) throw createError({ statusCode: 429, statusMessage: 'Too many requests' })

  const rt = billingRuntime(event)
  const provider = providerFor(rt, name)
  if (!provider || !rt.store) throw createError({ statusCode: 503, statusMessage: 'Billing is not configured' })

  let body: string
  try {
    const req = event.node?.req as AsyncIterable<Uint8Array> | undefined
    if (req && typeof (req as any)[Symbol.asyncIterator] === 'function') {
      body = await readLimitedBody(req, MAX_BODY, getHeader(event, 'content-length'))
    } else {
      // Runtimes without a readable Node stream: the length check still refuses honest oversize bodies.
      if (Number(getHeader(event, 'content-length') ?? 0) > MAX_BODY) throw new BodyTooLarge()
      body = (await readRawBody(event, 'utf8')) ?? ''
      if (body.length > MAX_BODY) throw new BodyTooLarge()
    }
  } catch (err) {
    if (err instanceof BodyTooLarge) throw createError({ statusCode: 413, statusMessage: 'Payload too large' })
    throw err
  }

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
  // Only events that changed something count, so provider retries are not counted twice.
  if (applied) {
    const step = verified.status === 'paid' ? 'payment_paid' : verified.status === 'failed' ? 'payment_failed' : 'subscription_canceled'
    await recordStep(rt.kv, step)
  }
  return { received: true, applied }
})
