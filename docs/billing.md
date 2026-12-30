# Billing

Server-side payment gateway. Providers are swappable behind one interface; routes never name a provider's
internals, and plans are never taken from the request.

## Modules

- `utils/billing/gateway.ts`: `BillingProvider` (`createCheckout`, `verifyWebhook`, `cancel`), `VerifiedEvent`,
  and the error classes `WebhookRejected` (a definite 400), `UpstreamError` (a 502, retry), `ProviderUnsupported`.
  Also `webhookErrorStatus`, `parseWebhookJson`, `timingSafeEqual`, `hmacSha256Hex`.
- `utils/billing/flow.ts`: Flow (CLP, one-time). Requests are HMAC-SHA256 signed. The payer email goes to Flow for
  that request only. Webhooks are confirmed by a signed `getStatus` call. A paid payment grants Pro for
  `FLOW_PRO_PERIOD_DAYS`. Cancel is unsupported.
- `utils/billing/paypal.ts`: PayPal subscriptions. Webhooks are checked with `verify-webhook-signature`. The OAuth
  token is cached until shortly before it expires.
- `utils/billing/fake.ts`: test-only provider (see *Test-only fake provider* below).
- `utils/billing/registry.ts`: `providerFromEnv(name, env, siteUrl)`. Returns null (not configured) when keys or
  required settings are missing.
- `utils/billing/checkoutInput.ts`: `parseCheckoutInput(body)`, the checkout request body rules.
- `utils/billing/bodyLimit.ts`: `readLimitedBody`, a capped webhook body reader.
- `utils/billing/store.ts`: `BillingStore`. D1 implementation (conditional SQL and batches) and a KV implementation
  for dev and tests. `billingStoreFor(env, kv, users)` picks the store for a request.
- `utils/billing/service.ts`: `startCheckout`, `cancelSubscription`, `applyBillingEvent`, `ownerLookup`.
- `server/utils/billingRuntime.ts`: env, account db, KV and the billing store for a request.
- Migrations: `0004_billing.sql` (pushed; tables `billing_subscriptions`, `billing_refs`, `billing_events`),
  `0005_billing_state.sql` (per-reference `status`, `paid_until`, `lease_until`, `updated_at`; event `nonce`),
  `0006_pro_until.sql` (`users.pro_until`, the cached end of the billing-derived Pro period).

## State model

- **Checkout slot** (`billing_subscriptions`, one row per account): decides who may create a provider checkout.
  `pending` (a checkout exists, unpaid) or `canceled` (free slot).
- **References** (`billing_refs`, one row per Flow token or PayPal subscription): `pending` -> `active` (paid)
  -> `canceling` -> `canceled`, or `pending` -> `failed` (Flow rejection). `paid_until` ends a one-time payment.
- **Plan**: an account is Pro while ANY of its references is entitled: `active` or `canceling`, and `paid_until`
  is null or later than now. A cancel downgrades at once once the provider accepts it (the reference moves to
  `canceled`); the provider's cancel webhook is then a no-op confirmation.
- An event changes only its own reference. The plan is then recomputed from all of the account's references,
  in the same atomic batch. So a stale or superseded reference cannot downgrade an account that is paid through
  another reference.

## Events

| Provider event | Reference moves to | Notes |
| --- | --- | --- |
| PayPal `BILLING.SUBSCRIPTION.ACTIVATED` | `active` | Also reactivates after a suspension. |
| PayPal `BILLING.SUBSCRIPTION.CANCELLED`, `EXPIRED`, `SUSPENDED` | `canceled` | The only PayPal events that end the entitlement. |
| PayPal `BILLING.SUBSCRIPTION.PAYMENT.FAILED` | (no change) | PayPal retries the payment. Not a downgrade. |
| Flow status 2 (paid) | `active`, `paid_until = now + FLOW_PRO_PERIOD_DAYS` | Confirmed by a signed getStatus call. |
| Flow status 3 (rejected) | `failed`, only if the row is still `pending` | A paid row is never touched. |
| Flow status 4 (canceled) | `canceled` | |
| Flow status 1 (pending) | (no change) | |

Each event is deduplicated by the provider's own id: PayPal's webhook event id, and Flow's `token:status`. An
event is recorded in the same batch as its change, so a crash rolls both back and the provider's retry applies it.
A repeat applies nothing. So ACTIVATED, SUSPENDED, ACTIVATED, PAYMENT.FAILED each apply in order.

## Routes

### `POST /api/billing/checkout` (session)

Request body:

```json
{ "provider": "flow" | "paypal", "email": "payer@example.com" }
```

- `provider` is required. Only `flow` and `paypal` are offered to users.
- `email` is optional for `paypal` and **required for `flow`**. It must be a well-formed address of at most 254
  characters, and it is trimmed. It is sent to Flow for that one request and is not stored in D1 or KV.
- A `paypal` request with a malformed `email` is still a 400. A well-formed one is ignored.
- The plan is always Pro. The client cannot choose a plan or a price.

Responses:

| Status | Body | Meaning |
| --- | --- | --- |
| 200 | `{ url, status: "created" \| "pending" }` | Redirect the browser to `url`. `pending` means an existing checkout was reused. |
| 400 | `billingProviderInvalid` | Unknown or missing `provider`. |
| 400 | `data.code: "billingEmailInvalid"` | Flow without a valid `email`, or a malformed `email` on any provider. |
| 401 | | Not signed in. |
| 409 | `alreadyPro` | The account is already Pro. No provider call. |
| 409 | `data.code: "checkoutInProgress"` | Another request is creating the checkout and has no URL yet. Retry shortly. |
| 502 | `billingUnavailable` | The provider failed while creating the checkout (non-2xx, timeout, network). |
| 503 | `billingUnavailable` | The provider is not configured, or no atomic billing store is available. |

### `POST /api/billing/cancel` (session)

No body. Responses:

| Status | Body | Meaning |
| --- | --- | --- |
| 200 | `{ status: "canceled" \| "noop" }` | `noop`: nothing to cancel, or a cancel is already in flight. |
| 409 | `cancelUnsupported` | The provider cannot cancel (Flow). |
| 502 | | The provider's cancel failed. The subscription stays active; retry. |
| 503 | `billingUnavailable` | The provider or the billing store is not configured. |

A cancel that was left in flight (its lease expired after the isolate died) is taken over by the next cancel.

### `POST /api/billing/webhook/[provider]` (provider signature)

Responses:

| Status | Meaning |
| --- | --- |
| 200 | `{ received: true, applied: boolean }`. `applied: false` for a repeat or an event we do not act on. |
| 400 | A definite rejection: malformed body (not JSON, not an object), missing PayPal headers, a failed signature, an unknown reference, or an account mismatch. The provider should not retry. |
| 404 | Unknown provider name. |
| 413 | Body over 64 KB. Refused by its declared length when given, otherwise cut off as it streams. |
| 429 | More than 120 deliveries a minute from one address (per isolate). |
| 502 | Verification could not finish: PayPal or Flow answered non-2xx, timed out, or was unreachable. The provider should retry. |
| 503 | The provider or the billing store is not configured. Nothing else uses 503. |

## Timeouts, leases and retries

- Every provider call has a 10 second timeout (`PROVIDER_TIMEOUT_MS`).
- A checkout claim without a URL blocks other callers for 30 seconds (`CLAIM_LEASE_MS`), which is longer than the
  provider timeout. So a live winner finishes before anyone else may claim, and no second provider checkout is
  created. A claim with a URL is reused for 15 minutes (`PENDING_TTL_MS`).
- A cancel holds its reference for 30 seconds (`CANCEL_LEASE_MS`). If the provider call never returns (the isolate
  died), the lease expires and a repeat cancel takes over.

## Storage

- **D1 is required in production.** Billing uses the `TICKERS_DB` binding (declared in `wrangler.toml`; CI applies
  migrations on deploy only when its token has `D1: Edit`, otherwise apply them by hand). Every state change is one statement or one atomic batch, so it holds across
  isolates.
- Without D1, billing answers 503 unless `BILLING_ENV` is `test` or `dev`. The KV fallback (`KALMATE_KV`) is not
  atomic: each operation is a read then a write, and only the in-process lock applies. So KV is used for tests and
  local development only.

## Configuration (secrets, never in the repo)

Set these as Cloudflare Pages environment variables or secrets (Settings > Environment Variables).
`wrangler.toml` declares no secrets. A provider is off until all of its required settings are present. A missing
environment setting is logged by name, and the provider is not configured. Nothing defaults to sandbox silently.

| Variable | Required | Notes |
| --- | --- | --- |
| `FLOW_API_KEY` | Flow | Flow API key. |
| `FLOW_SECRET_KEY` | Flow | Signs requests and verifies status calls. |
| `FLOW_ENVIRONMENT` | Flow | **Required**: `sandbox` or `live`. |
| `FLOW_PRICE_PRO_CLP` | No | Pro price in whole CLP. Default `9990`. |
| `FLOW_PRO_PERIOD_DAYS` | No | Days of Pro that one Flow payment buys. Default `30`. The product length is a pending decision. |
| `PAYPAL_CLIENT_ID` | PayPal | |
| `PAYPAL_CLIENT_SECRET` | PayPal | |
| `PAYPAL_WEBHOOK_ID` | PayPal | Used by `verify-webhook-signature`. |
| `PAYPAL_PLAN_ID` | PayPal | The Pro billing plan created in the PayPal dashboard. |
| `PAYPAL_ENVIRONMENT` | PayPal | **Required**: `sandbox` or `live`. |
| `BILLING_ENV` | Tests and dev | `test` or `dev` lets the KV store run. `test` also allows the fake provider. |
| `BILLING_FAKE_PROVIDER` | Tests only | Must be `1` (with `BILLING_ENV=test`). |
| `BILLING_FAKE_SECRET` | Tests only | Shared secret for the fake webhook header. |
| `CF_PAGES_BRANCH`, `NODE_ENV` | (read) | The fake provider is refused when `CF_PAGES_BRANCH` is `main` or `NODE_ENV` is `production`. |

## Test-only fake provider

It is built only when all of these hold: `BILLING_ENV=test`, `BILLING_FAKE_PROVIDER=1`, `BILLING_FAKE_SECRET` is
set, `NODE_ENV` is not `production`, and `CF_PAGES_BRANCH` is not `main`. In any other case the route answers 503,
and the test `fakeAllowed` checks each condition. The fake's secret is compared in constant time.

## Accepted risks and known gaps

- **Flow getStatus** is a GET whose query string carries `apiKey` and the signature `s`. We do not log these URLs,
  but a proxy or Flow's own access log may record them. This is Flow's API form, and this change could not verify
  the current Flow documentation for a POST alternative, so we accept the risk.
- **Flow expiry is enforced at read time.** `users.pro_until` caches when the billing-derived Pro period ends
  (migration 0006). It is written in the same batch as the plan. Any plan read (`accountPlanFor`, which
  `me` and entitlements use) compares it with the clock and persists Free once it has passed, so no query is
  needed per request. A manually granted Pro (no `pro_until`) and a renewing PayPal subscription are never expired.
- **Rate limit** on webhooks is per isolate, a best-effort brake, not a global quota.
- **KV** (dev and tests only) is not atomic across isolates, and its event dedupe is per isolate.

## Tests

`test/billing-gateway.test.ts` runs in `pnpm test`. It covers:

- Adapters with mocked `fetch`: Flow (signing, email required, status 3 and 4, network and non-2xx as 502),
  PayPal (signature, PAYMENT.FAILED not a downgrade, the three ending events, token cache, missing headers rejected
  before any call, `custom_id` mismatch), and malformed bodies (400, never 503).
- The service over two stores: KV, and D1 on `node:sqlite` running the real migrations. Two service instances
  (isolates) share one D1. They check exactly-once checkouts, cancels and webhook events across isolates, lease
  takeover, release after a provider failure, attribution of superseded references, and the plan from all
  references (stale ref, Flow rejection beside an active PayPal row).
- Event sequences, and a crash inside the batch rolling back so the provider's retry applies the event.
- Flow expiry (`paid_until`) and the request body rules, the body size limits, constant-time comparison, the
  explicit provider environments, the fake provider's gates, and the production store requirement.
