# Billing

Server-side payment gateway. Providers are swappable behind one interface; routes never name a provider.

## Modules

- `utils/billing/gateway.ts`: `BillingProvider` interface (`createCheckout`, `verifyWebhook`, `cancel`),
  `VerifiedEvent`, `ProviderUnsupported`, `WebhookRejected`, `hmacSha256Hex`.
- `utils/billing/flow.ts`: Flow (CLP, one-time). Requests are HMAC-SHA256 signed. Webhooks are confirmed by a
  signed `getStatus` call; the posted token alone is not trusted. Cancel is unsupported.
- `utils/billing/paypal.ts`: PayPal subscriptions. Webhooks are checked with `verify-webhook-signature`; only
  `SUCCESS` is accepted, and the event's `custom_id` must match the account that owns the subscription.
- `utils/billing/fake.ts`: test-only provider. Built only with `BILLING_FAKE_PROVIDER=1`, `BILLING_FAKE_SECRET`,
  and `NODE_ENV` not `production`; otherwise it is absent and its route answers 503.
- `utils/billing/registry.ts`: `providerFromEnv(name, env, siteUrl)`. Returns null when keys are missing.
- `utils/billing/service.ts`: `startCheckout`, `cancelSubscription`, `applyBillingEvent`, `ownerLookup`, `getSub`.
  Pure over injected deps (`{ db, kv, provider }`).
- `server/utils/billingRuntime.ts`: reads env, account db and KV for a request.

## Routes

| Route | Auth | Result |
| --- | --- | --- |
| `POST /api/billing/checkout` `{provider}` | session | `{url, status: created\|pending}`; 409 `alreadyPro`; 503 unconfigured |
| `POST /api/billing/webhook/[provider]` | provider signature | `{received, applied}`; 400 rejected; 503 when verification is unavailable |
| `POST /api/billing/cancel` | session | `{status: canceled\|noop}`; 409 `cancelUnsupported` |

Plans are never taken from the request. Only the webhook changes a plan, through `setUserPlan` (paid -> pro,
canceled or failed -> free).

## Idempotency

- Checkout: runs under a per-account lock. A pending checkout is reused for 15 minutes and returns the same URL.
  An account that is already Pro gets `alreadyPro` with no provider call.
- Cancel: `active -> canceling -> canceled` under the lock, so the provider's cancel runs at most once. Canceled,
  free, or a pending checkout with nothing paid are no-ops.
- Webhooks: applied once per `(provider, providerRef, status)`. Repeats are acknowledged and ignored.
- The lock is in-process. Across Worker isolates it is best effort, and the KV records prevent repeat work in
  the common case. A transactional store (D1) would make this exact.

## Configuration (secrets, never in the repo)

Flow: `FLOW_API_KEY`, `FLOW_SECRET_KEY`, optional `FLOW_ENVIRONMENT` (`sandbox` default), `FLOW_PRICE_PRO_CLP`.
PayPal: `PAYPAL_CLIENT_ID`, `PAYPAL_CLIENT_SECRET`, `PAYPAL_WEBHOOK_ID`, `PAYPAL_PLAN_ID`, optional
`PAYPAL_ENVIRONMENT` (`sandbox` default).

## Tests

`test/billing-gateway.test.ts`: adapters with mocked `fetch`, the service with fake providers, parallel checkout
and cancel, webhook dedupe, cross-account rejection, and 503 without keys.
