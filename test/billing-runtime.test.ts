// The billing route wiring: the store and the fake provider read the same merged environment (process.env plus
// the Cloudflare env), and the fake checkout page sits on the request's origin. No network, no real keys.
import { describe, it, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { billingRuntime, providerFor } from '../server/utils/billingRuntime.ts'

const KEYS = ['BILLING_ENV', 'BILLING_FAKE_PROVIDER', 'BILLING_FAKE_SECRET', 'NODE_ENV', 'CF_PAGES_BRANCH'] as const
const saved = Object.fromEntries(KEYS.map(k => [k, process.env[k]]))

afterEach(() => {
  for (const k of KEYS) {
    if (saved[k] === undefined) delete process.env[k]
    else process.env[k] = saved[k]
  }
})

/** A minimal event shaped like the Node request Nitro passes to the routes. */
function event(host: string, cf?: Record<string, unknown>) {
  return {
    path: '/api/billing/checkout',
    node: { req: { headers: { host }, socket: { encrypted: false } } },
    context: cf ? { cloudflare: { env: cf } } : {},
  }
}

describe('billingRuntime: the store sees process.env in dev and tests', () => {
  it('BILLING_ENV=test in process.env yields a store when no Cloudflare env is present', () => {
    process.env.BILLING_ENV = 'test'
    assert.ok(billingRuntime(event('localhost:3000')).store, 'KV-backed store for test')
  })

  it('without BILLING_ENV in process.env and no D1, production still has no store (routes answer 503)', () => {
    delete process.env.BILLING_ENV
    assert.equal(billingRuntime(event('localhost:3000')).store, null)
  })

  it('the Cloudflare env still wins over process.env for the same key', () => {
    process.env.BILLING_ENV = 'production'
    assert.ok(billingRuntime(event('localhost:3000', { BILLING_ENV: 'test' })).store)
  })

  it('a bound D1 binding (an object, not a string) still yields a store', () => {
    delete process.env.BILLING_ENV
    const d1 = { prepare() { return {} }, batch: async () => [] }
    assert.ok(billingRuntime(event('kalmate.pages.dev', { TICKERS_DB: d1 })).store)
  })

  it('on Cloudflare, BILLING_ENV=test in process.env alone does not enable the KV store', () => {
    process.env.BILLING_ENV = 'test'
    assert.equal(billingRuntime(event('kalmate.pages.dev', { SOME_VAR: 'x' })).store, null)
  })
})

describe('billingRuntime: the fake checkout page is on the request origin', () => {
  function enableFake() {
    process.env.BILLING_ENV = 'test'
    process.env.BILLING_FAKE_PROVIDER = '1'
    process.env.BILLING_FAKE_SECRET = 'fake-secret'
    delete process.env.NODE_ENV
    delete process.env.CF_PAGES_BRANCH
  }

  it('the fake checkout URL starts with the origin the request arrived on, not SITE_URL', async () => {
    enableFake()
    const rt = billingRuntime(event('localhost:3000'))
    const provider = providerFor(rt, 'fake')
    assert.ok(provider, 'the fake provider is built in test')
    const out = await provider.createCheckout({ id: 'u1', username: 'a' }, 'pro')
    assert.ok(out.url.startsWith('http://localhost:3000/'), `got ${out.url}`)
    assert.ok(!out.url.includes('kalmate.pages.dev'))
  })

  it('a preview host keeps the buyer on that host', async () => {
    enableFake()
    const provider = providerFor(billingRuntime(event('feat-billing.kalmate.pages.dev')), 'fake')
    const out = await provider!.createCheckout({ id: 'u1', username: 'a' }, 'pro')
    assert.ok(out.url.startsWith('https://feat-billing.kalmate.pages.dev/') || out.url.startsWith('http://feat-billing.kalmate.pages.dev/'), out.url)
  })

  it('on Cloudflare, process.env alone cannot enable the fake provider', () => {
    enableFake()
    assert.equal(providerFor(billingRuntime(event('x.kalmate.pages.dev', { SOME_VAR: 'x' })), 'fake'), null)
  })

  it('an untrusted Host header falls back to SITE_URL', async () => {
    enableFake()
    const provider = providerFor(billingRuntime(event('evil.com')), 'fake')
    const out = await provider!.createCheckout({ id: 'u1', username: 'a' }, 'pro')
    assert.ok(!out.url.includes('evil.com'), out.url)
  })
})
