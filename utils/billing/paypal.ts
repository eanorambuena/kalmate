// PayPal adapter: recurring Pro subscription (Billing Subscriptions API).
//  - Checkout: create a subscription with custom_id = account id; send the browser to its approve link.
//  - Webhooks: authenticity is checked with PayPal's verify-webhook-signature endpoint. Only a SUCCESS answer
//    is accepted. The account comes from our own records (ownerOf); the custom_id in the event must match it.
//  - Events: each carries PayPal's own unique event id, which is the dedupe key. PAYMENT.FAILED is not a
//    downgrade by itself (PayPal retries the payment); only CANCELLED, EXPIRED or SUSPENDED ends the entitlement.
//  - The OAuth token is cached until shortly before it expires, so webhook traffic does not mint tokens.
import { ProviderUnsupported, UpstreamError, WebhookRejected, parseWebhookJson, type BillingProvider, type BillingStatus, type CheckoutAccount, type OwnerLookup, type VerifiedEvent, type WebhookRequest } from './gateway.ts'
import type { PlanId } from './plans.ts'
import type { FetchLike } from './flow.ts'
import { PROVIDER_TIMEOUT_MS } from './store.ts'

export interface PayPalConfig {
  clientId: string
  clientSecret: string
  webhookId: string
  /** Billing plan id created in the PayPal dashboard for Pro. */
  planId: string
  /** 'sandbox' or 'live'. Required; the registry refuses to build the provider without it. */
  environment: string
  siteUrl: string
  /** Clock for the token cache. */
  now?: () => number
}

export function paypalBase(environment: string): string {
  return environment === 'live' ? 'https://api-m.paypal.com' : 'https://api-m.sandbox.paypal.com'
}

/** Subscription events that end the entitlement. PAYMENT.FAILED is deliberately absent. */
const EVENT_STATUS: Record<string, BillingStatus> = {
  'BILLING.SUBSCRIPTION.ACTIVATED': 'paid',
  'BILLING.SUBSCRIPTION.CANCELLED': 'canceled',
  'BILLING.SUBSCRIPTION.EXPIRED': 'canceled',
  'BILLING.SUBSCRIPTION.SUSPENDED': 'canceled',
}

/** PayPal's error envelope. `name` is the generic HTTP name; the specific cause is in `details[].issue`. */
interface PayPalErrorBody {
  name?: string
  details?: { issue?: string }[]
}

/** The subscription is in a state that does not allow the action, e.g. it is already canceled. */
function isStatusConflict(err: PayPalErrorBody | null): boolean {
  if (err?.name === 'SUBSCRIPTION_STATUS_INVALID') return true
  return Array.isArray(err?.details) && err.details.some(d => d?.issue === 'SUBSCRIPTION_STATUS_INVALID')
}

const REQUIRED_HEADERS =['paypal-auth-algo', 'paypal-cert-url', 'paypal-transmission-id', 'paypal-transmission-time', 'paypal-transmission-sig'] as const

/** Process-wide token cache: one token per (API base, client id), refreshed a minute before expiry. */
const tokenCache = new Map<string, { token: string; expiresAt: number }>()
const TOKEN_MARGIN_MS = 60 * 1000

export function createPayPalProvider(cfg: PayPalConfig, fetchImpl: FetchLike = fetch): BillingProvider {
  const base = paypalBase(cfg.environment)
  const cacheKey = `${base}|${cfg.clientId}`
  const clock = cfg.now ?? Date.now

  async function accessToken(): Promise<string> {
    const cached = tokenCache.get(cacheKey)
    if (cached && cached.expiresAt > clock()) return cached.token
    const basic = btoa(`${cfg.clientId}:${cfg.clientSecret}`)
    let res: Response
    try {
      res = await fetchImpl(`${base}/v1/oauth2/token`, {
        method: 'POST',
        headers: { authorization: `Basic ${basic}`, 'content-type': 'application/x-www-form-urlencoded' },
        body: 'grant_type=client_credentials',
        signal: AbortSignal.timeout(PROVIDER_TIMEOUT_MS),
      })
    } catch (err) {
      throw new UpstreamError(`paypal: token unreachable: ${(err as Error)?.name ?? 'error'}`)
    }
    const data = await res.json().catch(() => null) as { access_token?: string; expires_in?: number } | null
    if (!res.ok || !data?.access_token) throw new UpstreamError(`paypal: token request failed (${res.status})`)
    const ttl = Math.max(0, Number(data.expires_in ?? 300) * 1000 - TOKEN_MARGIN_MS)
    tokenCache.set(cacheKey, { token: data.access_token, expiresAt: clock() + ttl })
    return data.access_token
  }

  async function api(path: string, init: { method: string; body?: unknown }) {
    const token = await accessToken()
    try {
      return await fetchImpl(`${base}${path}`, {
        method: init.method,
        headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
        body: init.body === undefined ? undefined : JSON.stringify(init.body),
        signal: AbortSignal.timeout(PROVIDER_TIMEOUT_MS),
      })
    } catch (err) {
      throw new UpstreamError(`paypal: request unreachable: ${(err as Error)?.name ?? 'error'}`)
    }
  }

  return {
    id: 'paypal',

    async createCheckout(user: CheckoutAccount, plan: PlanId) {
      if (plan !== 'pro') throw new Error('paypal: only the pro plan is sold')
      const res = await api('/v1/billing/subscriptions', {
        method: 'POST',
        body: {
          plan_id: cfg.planId,
          custom_id: user.id,
          application_context: {
            brand_name: 'Kalmate',
            user_action: 'SUBSCRIBE_NOW',
            return_url: `${cfg.siteUrl}/terminal/pricing`,
            cancel_url: `${cfg.siteUrl}/terminal/pricing`,
          },
        },
      })
      const data = await res.json().catch(() => null) as { id?: string; links?: { rel: string; href: string }[] } | null
      const approve = data?.links?.find(l => l.rel === 'approve')?.href
      if (!res.ok || !data?.id || !approve) throw new UpstreamError(`paypal: create failed (${res.status})`)
      return { url: approve, providerRef: data.id }
    },

    async verifyWebhook(req: WebhookRequest, ownerOf: OwnerLookup): Promise<VerifiedEvent | null> {
      const h = req.headers
      // Without PayPal's headers this cannot be a PayPal delivery. Refuse before any outbound call.
      for (const name of REQUIRED_HEADERS) if (!h[name]) throw new WebhookRejected(`paypal: missing ${name}`)
      const event = parseWebhookJson<{ id?: string; event_type?: string; resource?: { id?: string; custom_id?: string } }>(req.body)
      if (typeof event.id !== 'string' || !event.id) throw new WebhookRejected('paypal: no event id')
      const res = await api('/v1/notifications/verify-webhook-signature', {
        method: 'POST',
        body: {
          auth_algo: h['paypal-auth-algo'],
          cert_url: h['paypal-cert-url'],
          transmission_id: h['paypal-transmission-id'],
          transmission_time: h['paypal-transmission-time'],
          transmission_sig: h['paypal-transmission-sig'],
          webhook_id: cfg.webhookId,
          webhook_event: event,
        },
      })
      // A non-2xx is PayPal failing, not a verdict on the event: the provider should retry.
      if (!res.ok) throw new UpstreamError(`paypal: verify failed (${res.status})`)
      const verdict = await res.json().catch(() => null) as { verification_status?: string } | null
      if (verdict?.verification_status !== 'SUCCESS') throw new WebhookRejected('paypal: signature not verified')

      const status = event.event_type ? EVENT_STATUS[event.event_type] : undefined
      const providerRef = event.resource?.id
      if (!status) return null
      if (!providerRef) throw new WebhookRejected('paypal: no subscription id')
      const owner = await ownerOf(providerRef)
      if (!owner) throw new WebhookRejected('paypal: unknown subscription')
      if (event.resource?.custom_id !== owner) throw new WebhookRejected('paypal: account mismatch')
      return { userId: owner, status, providerRef, eventId: event.id, paidUntil: null }
    },

    /**
     * Idempotent. A 422 is only success when PayPal names the status conflict (SUBSCRIPTION_STATUS_INVALID);
     * any other 422 is checked against the subscription itself, and counts as success only when it is
     * CANCELLED or EXPIRED. Every other failure is an UpstreamError so the caller can retry.
     */
    async cancel(subscriptionRef: string) {
      const path = `/v1/billing/subscriptions/${encodeURIComponent(subscriptionRef)}`
      const res = await api(`${path}/cancel`, {
        method: 'POST',
        body: { reason: 'Canceled by the account holder' },
      })
      if (res.ok) return
      if (res.status !== 422) throw new UpstreamError(`paypal: cancel failed (${res.status})`)
      const err = await res.json().catch(() => null) as PayPalErrorBody | null
      if (isStatusConflict(err)) return
      const sub = await api(path, { method: 'GET' })
      const current = sub.ok ? await sub.json().catch(() => null) as { status?: string } | null : null
      if (current?.status === 'CANCELLED' || current?.status === 'EXPIRED') return
      throw new UpstreamError(`paypal: cancel failed (${res.status})`)
    },
  }
}

export { ProviderUnsupported }
