# Billing

Server-side payment gateway. Providers are swappable behind one interface; routes never name a provider's
internals, and plans are never taken from the request.

## Modules

- `utils/billing/gateway.ts`: `BillingProvider` interface (`createCheckout`, `verifyWebhook`, `cancel`),
  `VerifiedEvent`, `ProviderUnsupported`, `WebhookRejected`, `webhookErrorStatus`, `parseWebhookJson`,
  `hmacSha256Hex`.
- `utils/billing/flow.ts`: Flow (CLP, one-time). Requests are HMAC-SHA256 signed. The payer email is sent to Flow
  for that request. Webhooks are confirmed by a signed `getStatus` call; the posted token alone is not trusted.
  Cancel is unsupported.
- `utils/billing/paypal.ts`: PayPal subscriptions. Webhooks are checked with `verify-webhook-signature`; only
  `SUCCESS` is accepted, and the event's `custom_id` must match the account that owns the subscription.
- `utils/billing/fake.ts`: test-only provider. Built only with `BILLING_FAKE_PROVIDER=1`, `BILLING_FAKE_SECRET`,
  and `NODE_ENV` not `production`; otherwise it is absent and its route answers 503.
- `utils/billing/registry.ts`: `providerFromEnv(name, env, siteUrl)`. Returns null when keys are missing.
- `utils/billing/checkoutInput.ts`: `parseCheckoutInput(body)` validates the checkout request body.
- `utils/billing/store.ts`: `BillingStore`, the persistence interface. D1 implementation (conditional SQL) and a
  KV fallback. `billingStoreFor(env, kv)` picks D1 when `TICKERS_DB` is bound.
- `utils/billing/service.ts`: `startCheckout`, `cancelSubscription`, `applyBillingEvent`, `ownerLookup`.
  Pure over injected deps (`{ db, kv, store?, provider }`).
- `server/utils/billingRuntime.ts`: reads env, account db, KV and billing store for a request.
- `migrations/0004_billing.sql`: `billing_subscriptions`, `billing_refs`, `billing_events` (D1, same database as
  `users`).

## Routes

### `POST /api/billing/checkout` (session)

Request body:

```json
{ "provider": "flow" | "paypal", "email": "payer@example.com" }
```

- `provider` is required. Only `flow` and `paypal` are offered to users (`fake` exists only in tests).
- `email` is optional for `paypal` and **required for `flow`**. It must be a well-formed address of at most 254
  characters; it is trimmed. It is sent to Flow for that one request and is not stored in D1 or KV.
- A `paypal` request with a malformed `email` is still a 400; a well-formed one is ignored.
- The plan is always Pro. The client cannot choose a plan or a price.

Responses:

| Status | Body | Meaning |
| --- | --- | --- |
| 200 | `{ url, status: "created" \| "pending" }` | Redirect the browser to `url`. `pending` means an existing checkout was reused. |
| 400 | `billingProviderInvalid` | Unknown or missing `provider`. |
| 400 | `data.code: "billingEmailInvalid"` | Flow without a valid `email`, or a malformed `email` on any provider. |
| 401 | | Not signed in. |
| 409 | `alreadyPro` | The account is already Pro. No provider call. |
| 409 | `data.code: "checkoutInProgress"` | Another request is creating the checkout and has not produced a URL yet. Retry shortly. |
| 503 | `billingUnavailable` | The provider is not configured (keys missing). |

### `POST /api/billing/cancel` (session)

No body. Responses:

| Status | Body | Meaning |
| --- | --- | --- |
| 200 | `{ status: "canceled" \| "noop" }` | `noop`: nothing to cancel, or a cancel is already done or in flight. |
| 409 | `cancelUnsupported` | The provider cannot cancel (Flow). |
| 503 | `billingUnavailable` | The provider is not configured. |

The downgrade to Free comes from the webhook, not from this route.

### `POST /api/billing/webhook/[provider]` (provider signature)

Responses:

| Status | Meaning |
| --- | --- |
| 200 | `{ received: true, applied: boolean }`. `applied: false` for a repeat or an event we do not act on. |
| 400 | Malformed body (not JSON, or not an object), a failed signature or status check, an unknown reference, or an account mismatch. The provider should not retry. |
| 404 | Unknown provider name. |
| 413 | Body larger than 64 KB. |
| 502 | Verification could not finish because an upstream call (PayPal or Flow) failed. The provider should retry. |
| 503 | This provider is not configured. Nothing else uses 503. |

## Idempotency

Each rule is one conditional write in `store.ts`, so it holds across Worker isolates when D1 is bound.

- **Checkout.** The caller whose conditional `INSERT ... ON CONFLICT(user_id) DO UPDATE ... WHERE` changes one row
  is the only one that calls the provider. It is allowed to claim when there is no row, when the row is
  `canceled`, or when it is `pending` and stale. A stale pending row has a URL and is older than 15 minutes, or it
  has no URL and is older than 30 seconds (the winner is presumed dead). Everyone else reads the winner's row and
  returns its URL. If the winner has not stored a URL yet, they wait briefly and retry; if it still has not, they
  get `checkoutInProgress`. A failed provider call releases the slot.
- **Cancel.** `active -> canceling` is one conditional `UPDATE`. Only its winner calls the provider, then moves the
  row to `canceled`. A failed provider call moves it back to `active`. A pending checkout (nothing paid) is set to
  `canceled` without a provider call.
- **Webhooks.** `billing_events.event_id` (`provider:providerRef:status`) is claimed with `INSERT OR IGNORE`. The
  winner applies the plan change; a repeat returns `applied: false`. If applying fails, the claim is released so
  the provider's retry can apply it.
- **Attribution.** `billing_refs` maps every provider reference to its account, so a payment made from an earlier
  checkout still finds its owner after a newer checkout has replaced it.

Without D1 (`TICKERS_DB` unbound: dev and tests), the same rules run on KV under the in-process lock. That is best
effort across isolates; it is for development only.

## Configuration (secrets, never in the repo)

Set these as Cloudflare Pages environment variables or secrets (the Pages dashboard, Settings > Environment
Variables). `wrangler.toml` declares no secrets. A provider is off until all of its required keys are present.

| Variable | Required | Notes |
| --- | --- | --- |
| `FLOW_API_KEY` | Flow | Flow API key. |
| `FLOW_SECRET_KEY` | Flow | Signs requests and verifies status calls. |
| `FLOW_PRICE_PRO_CLP` | No | Pro price in whole CLP. Default `9990`. |
| `FLOW_ENVIRONMENT` | No | `sandbox` (default) or `live`. |
| `PAYPAL_CLIENT_ID` | PayPal | |
| `PAYPAL_CLIENT_SECRET` | PayPal | |
| `PAYPAL_WEBHOOK_ID` | PayPal | Used by `verify-webhook-signature`. |
| `PAYPAL_PLAN_ID` | PayPal | The Pro billing plan created in the PayPal dashboard. |
| `PAYPAL_ENVIRONMENT` | No | `sandbox` (default) or `live`. |
| `BILLING_FAKE_PROVIDER` | Tests only | Must be `1` to build the fake provider. |
| `BILLING_FAKE_SECRET` | Tests only | Shared secret for the fake webhook header. |
| `NODE_ENV` | Tests only | The fake provider is never built when this is `production`. |

Where the database binding comes from: `TICKERS_DB` (D1) is declared by `scripts/provision-lib.mjs` and applies
`migrations/` on deploy. Without it, billing falls back to KV.

## Tests

`test/billing-gateway.test.ts` runs in `pnpm test`. It covers:

- Adapters with mocked `fetch`: Flow (signing, email required), PayPal (signature, `custom_id` mismatch), and
  malformed webhook bodies (400, never 503).
- The service over two kinds of store: KV, and D1 on `node:sqlite` running the real migrations. Two service
  instances (isolates) share one D1. They check that parallel checkouts, cancels and webhook deliveries across
  isolates take effect once, that a stale or abandoned claim is taken over, and that a failed provider call
  releases the slot.
- The request body rules (`parseCheckoutInput`) and that the payer email is not stored.
