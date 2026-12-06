// PayPal adapter: recurring Pro subscription (Billing Subscriptions API).
//  - Checkout: create a subscription with custom_id = account id; send the browser to its approve link.
//  - Webhooks: authenticity is checked with PayPal's verify-webhook-signature endpoint. Only a
//    SUCCESS answer is accepted. The account comes from our own records (ownerOf); the custom_id in
//    the event must match it or the event is rejected.
import { ProviderUnsupported, WebhookRejected, parseWebhookJson, type BillingProvider, type BillingStatus, type CheckoutAccount, type OwnerLookup, type VerifiedEvent, type WebhookRequest } from './gateway.ts'
import type { PlanId } from './plans.ts'
import type { FetchLike } from './flow.ts'

export interface PayPalConfig {
  clientId: string
  clientSecret: string
  webhookId: string
  /** Billing plan id created in the PayPal dashboard for Pro. */
  planId: string
  /** 'sandbox' (default) or 'live'. */
  environment?: string
  siteUrl: string
}

export function paypalBase(environment?: string): string {
  return environment === 'live' ? 'https://api-m.paypal.com' : 'https://api-m.sandbox.paypal.com'
}

const EVENT_STATUS: Record<string, BillingStatus> = {
  'BILLING.SUBSCRIPTION.ACTIVATED': 'paid',
  'BILLING.SUBSCRIPTION.CANCELLED': 'canceled',
  'BILLING.SUBSCRIPTION.EXPIRED': 'canceled',
  'BILLING.SUBSCRIPTION.SUSPENDED': 'canceled',
  'BILLING.SUBSCRIPTION.PAYMENT.FAILED': 'failed',
}

export function createPayPalProvider(cfg: PayPalConfig, fetchImpl: FetchLike = fetch): BillingProvider {
  const base = paypalBase(cfg.environment)

  async function accessToken(): Promise<string> {
    const basic = btoa(`${cfg.clientId}:${cfg.clientSecret}`)
    const res = await fetchImpl(`${base}/v1/oauth2/token`, {
      method: 'POST',
      headers: { authorization: `Basic ${basic}`, 'content-type': 'application/x-www-form-urlencoded' },
      body: 'grant_type=client_credentials',
    })
    const data = await res.json().catch(() => null) as { access_token?: string } | null
    if (!res.ok || !data?.access_token) throw new Error(`paypal: token request failed (${res.status})`)
    return data.access_token
  }

  async function api(path: string, init: { method: string; body?: unknown }) {
    const token = await accessToken()
    return fetchImpl(`${base}${path}`, {
      method: init.method,
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
    })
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
      if (!res.ok || !data?.id || !approve) throw new Error(`paypal: create failed (${res.status})`)
      return { url: approve, providerRef: data.id }
    },

    async verifyWebhook(req: WebhookRequest, ownerOf: OwnerLookup): Promise<VerifiedEvent | null> {
      const h = req.headers
      const event = parseWebhookJson<{ event_type?: string; resource?: { id?: string; custom_id?: string } }>(req.body)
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
      const verdict = await res.json().catch(() => null) as { verification_status?: string } | null
      if (!res.ok || verdict?.verification_status !== 'SUCCESS') throw new WebhookRejected('paypal: signature not verified')

      const status = event.event_type ? EVENT_STATUS[event.event_type] : undefined
      const providerRef = event.resource?.id
      if (!status) return null
      if (!providerRef) throw new WebhookRejected('paypal: no subscription id')
      const owner = await ownerOf(providerRef)
      if (!owner) throw new WebhookRejected('paypal: unknown subscription')
      if (event.resource?.custom_id !== owner) throw new WebhookRejected('paypal: account mismatch')
      return { userId: owner, status, providerRef }
    },

    async cancel(subscriptionRef: string) {
      const res = await api(`/v1/billing/subscriptions/${encodeURIComponent(subscriptionRef)}/cancel`, {
        method: 'POST',
        body: { reason: 'Canceled by the account holder' },
      })
      if (!res.ok && res.status !== 204) throw new Error(`paypal: cancel failed (${res.status})`)
    },
  }
}

export { ProviderUnsupported }
