// Shared request-side wiring for the billing routes: the runtime env, the account, KV and billing store
// handles, and the provider picked by name. Secrets come only from the Cloudflare env or process.env, never
// from the request.
//
// The billing store is null in production when D1 (TICKERS_DB) is not bound. Billing then answers 503, because
// the KV fallback is not atomic and must not decide who pays or who is Pro outside dev and tests.
import { kvFor, type KvLike } from '../../utils/auth/kv.ts'
import { accountDbFor, type AccountDb } from '../../utils/auth/users.ts'
import { providerFromEnv, type Env, type BillingProviderName } from '../../utils/billing/registry.ts'
import type { BillingProvider } from '../../utils/billing/gateway.ts'
import { billingStoreFor, type BillingStore } from '../../utils/billing/store.ts'
import { SITE_URL } from '../../utils/seo.ts'

export interface BillingRuntime {
  env: Env
  db: AccountDb
  kv: KvLike
  /** Null when no atomic store is available for this environment. Routes answer 503. */
  store: BillingStore | null
}

export function billingRuntime(event: any): BillingRuntime {
  const cf = event.context?.cloudflare?.env
  const proc: Env = typeof process !== 'undefined' && process.env ? process.env as Env : {}
  const env: Env = { ...proc }
  for (const [k, v] of Object.entries(cf ?? {})) if (typeof v === 'string') env[k] = v
  const kv = kvFor(cf)
  const db = accountDbFor(cf)
  return { env, db, kv, store: billingStoreFor(cf, kv, db.users) }
}

/** The configured provider, or null when it is not configured (routes answer 503). */
export function providerFor(rt: BillingRuntime, name: BillingProviderName): BillingProvider | null {
  return providerFromEnv(name, rt.env, SITE_URL)
}
