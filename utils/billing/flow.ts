// Flow (flow.cl, Chile) adapter. One-time CLP payments.
//  - Requests are signed: params sorted by name, concatenated as name+value, HMAC-SHA256 with the
//    secret key, sent as `s`.
//  - Flow posts a `token` to our confirmation URL. Its status is not trusted from the post: we ask
//    Flow for the status of that token with a signed getStatus call, and act on that answer.
import { hmacSha256Hex, ProviderUnsupported, WebhookRejected, type BillingProvider, type CheckoutAccount, type OwnerLookup, type WebhookRequest, type VerifiedEvent } from './gateway.ts'
import type { PlanId } from './plans.ts'

export interface FlowConfig {
  apiKey: string
  secretKey: string
  /** 'sandbox' (default) or 'live'. */
  environment?: string
  /** Public origin of this site, for Flow's return and confirmation URLs. */
  siteUrl: string
  /** Price in whole CLP for each plan. */
  priceClp: Record<PlanId, number>
}

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>

export function flowBase(environment?: string): string {
  return environment === 'live' ? 'https://www.flow.cl/api' : 'https://sandbox.flow.cl/api'
}

/** The signature Flow expects: sorted name+value pairs, HMAC-SHA256 hex. The `s` field itself is excluded. */
export async function signFlowParams(params: Record<string, string>, secretKey: string): Promise<string> {
  const payload = Object.keys(params).filter(k => k !== 's').sort().map(k => k + params[k]).join('')
  return hmacSha256Hex(secretKey, payload)
}

/** Flow status codes, from its getStatus API. */
const FLOW_STATUS: Record<number, VerifiedEvent['status'] | null> = {
  1: null, // pending: nothing to do yet
  2: 'paid',
  3: 'failed', // rejected
  4: 'canceled',
}

export function createFlowProvider(cfg: FlowConfig, fetchImpl: FetchLike = fetch): BillingProvider {
  const base = flowBase(cfg.environment)

  async function signedForm(path: string, params: Record<string, string>) {
    const body: Record<string, string> = { apiKey: cfg.apiKey, ...params }
    body.s = await signFlowParams(body, cfg.secretKey)
    return new URLSearchParams(body)
  }

  return {
    id: 'flow',

    async createCheckout(user: CheckoutAccount, plan: PlanId) {
      const amount = cfg.priceClp[plan]
      if (!Number.isInteger(amount) || amount <= 0) throw new Error('flow: no CLP price for plan')
      // commerceOrder is our own reference; it is not the user id and it is not trusted on the way back.
      // Flow needs the payer's email. It is sent to Flow for this request only; it is not stored.
      if (!user.email) throw new Error('flow: payer email is required')
      const commerceOrder = `kal-${crypto.randomUUID().replace(/-/g, '').slice(0, 24)}`
      const form = await signedForm('/payment/create', {
        commerceOrder,
        subject: 'Kalmate Pro',
        currency: 'CLP',
        amount: String(amount),
        email: user.email,
        urlConfirmation: `${cfg.siteUrl}/api/billing/webhook/flow`,
        urlReturn: `${cfg.siteUrl}/terminal/pricing`,
      })
      const res = await fetchImpl(`${base}/payment/create`, {
        method: 'POST',
        headers: { 'content-type': 'application/x-www-form-urlencoded' },
        body: form,
      })
      const data = await res.json().catch(() => null) as { token?: string; url?: string } | null
      if (!res.ok || !data?.token || !data.url) throw new Error(`flow: create failed (${res.status})`)
      return { url: `${data.url}?token=${encodeURIComponent(data.token)}`, providerRef: data.token }
    },

    async verifyWebhook(req: WebhookRequest, ownerOf: OwnerLookup): Promise<VerifiedEvent | null> {
      const token = new URLSearchParams(req.body).get('token')
      if (!token || token.length > 256) throw new WebhookRejected('flow: missing token')
      const owner = await ownerOf(token)
      if (!owner) throw new WebhookRejected('flow: unknown token')
      const qs = new URLSearchParams({ apiKey: cfg.apiKey, token })
      qs.set('s', await signFlowParams(Object.fromEntries(qs), cfg.secretKey))
      const res = await fetchImpl(`${base}/payment/getStatus?${qs}`)
      const data = await res.json().catch(() => null) as { status?: number } | null
      if (!res.ok || typeof data?.status !== 'number') throw new WebhookRejected('flow: status check failed')
      const status = FLOW_STATUS[data.status]
      if (!status) return null
      return { userId: owner, status, providerRef: token }
    },

    async cancel() {
      throw new ProviderUnsupported('flow payments are one-time; there is no subscription to cancel')
    },
  }
}
