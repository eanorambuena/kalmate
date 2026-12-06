// Test-only payment provider. It is built only when BILLING_FAKE_PROVIDER=1 AND BILLING_FAKE_SECRET is
// set AND NODE_ENV is not 'production'. Otherwise the registry returns null and the routes answer 503.
// Its "webhooks" are a JSON body {ref, status} carrying the shared secret in the x-fake-secret header.
import { WebhookRejected, parseWebhookJson, type BillingProvider, type CheckoutAccount, type OwnerLookup, type VerifiedEvent, type WebhookRequest } from './gateway.ts'
import type { PlanId } from './plans.ts'

export interface FakeConfig {
  secret: string
  /** Base URL where the fake checkout page lives (a route on this site). */
  checkoutBase: string
}

export function createFakeProvider(cfg: FakeConfig): BillingProvider {
  return {
    id: 'fake',
    async createCheckout(user: CheckoutAccount, plan: PlanId) {
      const ref = `fake-${crypto.randomUUID().slice(0, 12)}`
      return { url: `${cfg.checkoutBase}?ref=${ref}&plan=${plan}`, providerRef: ref }
    },
    async verifyWebhook(req: WebhookRequest, ownerOf: OwnerLookup): Promise<VerifiedEvent | null> {
      if (req.headers['x-fake-secret'] !== cfg.secret) throw new WebhookRejected('fake: bad secret')
      const data = parseWebhookJson<{ ref?: string; status?: VerifiedEvent['status'] }>(req.body)
      if (!data.ref || !data.status) throw new WebhookRejected('fake: malformed')
      const owner = await ownerOf(data.ref)
      if (!owner) throw new WebhookRejected('fake: unknown ref')
      return { userId: owner, status: data.status, providerRef: data.ref }
    },
    async cancel() {
      // Nothing to call; the state change is recorded by the service.
    },
  }
}
