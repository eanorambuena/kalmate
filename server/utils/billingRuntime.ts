// Shared request-side wiring for the billing routes: the runtime env, the account, KV and billing store
// handles, and the provider picked by name. Secrets come only from the Cloudflare env or process.env, never
// from the request.
//
// The billing store is null in production when D1 (TICKERS_DB) is not bound. Billing then answers 503, because
// the KV fallback is not atomic and must not decide who pays or who is Pro outside dev and tests.
import { getRequestURL } from 'h3'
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
  /** The origin the request arrived on. Only the test-only fake provider uses it; real providers use SITE_URL. */
  origin: string
  /** The env the test-only fake provider gate reads: the Cloudflare env when present, so process.env cannot enable it there. */
  fakeEnv: Env
}

/**
 * The request's origin when its host is trusted (loopback, or a kalmate.pages.dev preview), else SITE_URL.
 * The Host header is caller-controlled, so an arbitrary host never ends up in a stored checkout URL.
 */
export function requestOrigin(event: any): string {
  try {
    const url = getRequestURL(event)
    const h = url.hostname
    const trusted = h === 'localhost' || h === '127.0.0.1' || h === '[::1]' || h === '::1' || h.endsWith('.kalmate.pages.dev')
    return trusted ? url.origin : SITE_URL
  } catch {
    return SITE_URL
  }
}

export function billingRuntime(event: any): BillingRuntime {
  const cf = event.context?.cloudflare?.env
  const proc: Env = typeof process !== 'undefined' && process.env ? process.env as Env : {}
  const env: Env = { ...proc }
  for (const [k, v] of Object.entries(cf ?? {})) if (typeof v === 'string') env[k] = v
  const kv = kvFor(cf)
  const db = accountDbFor(cf)
  // On Cloudflare the store reads only the Cloudflare env, so a stray BILLING_ENV in process.env cannot turn on
  // the non-atomic KV store in production. Without a Cloudflare env (local dev, tests) process.env counts.
  const store = billingStoreFor(cf ?? env, kv, db.users)
  const fakeEnv: Env = cf ? Object.fromEntries(Object.entries(cf).filter(([, v]) => typeof v === 'string')) as Env : env
  return { env, db, kv, store, origin: requestOrigin(event), fakeEnv }
}

/**
 * The configured provider, or null when it is not configured (routes answer 503).
 * The fake checkout page lives on the origin that served the request, so a non-production host does not send
 * the buyer off the site. Real providers keep SITE_URL, because their return and webhook URLs must be public.
 */
export function providerFor(rt: BillingRuntime, name: BillingProviderName): BillingProvider | null {
  if (name === 'fake') return providerFromEnv(name, rt.fakeEnv, rt.origin)
  return providerFromEnv(name, rt.env, SITE_URL)
}
