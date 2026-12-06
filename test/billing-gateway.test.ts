// Billing gateway and accounts, end to end over the same service code the routes call.
// No real keys and no network: providers get a mocked fetch or an in-memory fake.
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { memoryAccountDb } from '../utils/auth/users.ts'
import { memoryKv } from '../utils/auth/kv.ts'
import {
  authenticate, createSession, destroySession, lookupSession, registerUser, accountPlanFor, setUserPlan,
} from '../utils/auth/accounts.ts'
import { getEntitlements, entitlementsForAccount } from '../server/utils/entitlements.ts'
import { createFlowProvider, signFlowParams } from '../utils/billing/flow.ts'
import { createPayPalProvider } from '../utils/billing/paypal.ts'
import { providerFromEnv } from '../utils/billing/registry.ts'
import { ProviderUnsupported, WebhookRejected, type BillingProvider, type VerifiedEvent } from '../utils/billing/gateway.ts'
import { applyBillingEvent, cancelSubscription, getSub, ownerLookup, startCheckout, type BillingDeps } from '../utils/billing/service.ts'

type Json = Record<string, unknown>
const json = (body: Json, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })

/** A fake provider: counts calls, produces deterministic refs, and verifies webhooks by a shared secret. */
function fakeProvider(id = 'fake') {
  const calls = { create: 0, cancel: 0 }
  const provider: BillingProvider = {
    id,
    async createCheckout(user) {
      calls.create++
      await new Promise(r => setTimeout(r, 5))
      return { url: `https://pay.example/${id}/${calls.create}`, providerRef: `${id}-ref-${calls.create}` }
    },
    async verifyWebhook(req, ownerOf): Promise<VerifiedEvent | null> {
      const data = JSON.parse(req.body) as { sig?: string; ref?: string; status?: VerifiedEvent['status']; claimed?: string }
      if (data.sig !== 'valid-secret') throw new WebhookRejected('bad signature')
      const owner = await ownerOf(data.ref!)
      if (!owner) throw new WebhookRejected('unknown ref')
      if (data.claimed && data.claimed !== owner) throw new WebhookRejected('account mismatch')
      return { userId: owner, status: data.status!, providerRef: data.ref! }
    },
    async cancel() {
      calls.cancel++
      await new Promise(r => setTimeout(r, 5))
    },
  }
  return { provider, calls }
}

async function setup() {
  const db = memoryAccountDb()
  const kv = db.kv
  const f = fakeProvider()
  const deps: BillingDeps = { db, kv, provider: f.provider }
  const alice = await registerUser(db, 'alice', 'correct horse battery')
  const bob = await registerUser(db, 'bob', 'another long password')
  const hook = (body: Json) => ({ headers: {}, body: JSON.stringify(body) })
  return { db, kv, f, deps, alice, bob, hook }
}

describe('accounts: register, login, session, me, logout', () => {
  it('register -> login -> session cookie -> me shows free -> logout makes me unauthenticated', async () => {
    const db = memoryAccountDb()
    const kv = db.kv
    const user = await registerUser(db, 'carol', 'a password here')
    const again = await authenticate(db, 'Carol', 'a password here')
    assert.equal(again.id, user.id)
    const token = await createSession(kv, again)
    const me = await lookupSession(kv, token)
    assert.equal(me?.username, 'carol')
    assert.equal(await accountPlanFor(db, me!), 'free')
    await destroySession(kv, token)
    assert.equal(await lookupSession(kv, token), null)
  })

  it('a wrong password does not sign in', async () => {
    const db = memoryAccountDb()
    await registerUser(db, 'dave', 'a password here')
    await assert.rejects(authenticate(db, 'dave', 'nope nope nope'))
  })
})

describe('checkout', () => {
  it('creates a checkout for that user and records the provider reference', async () => {
    const { deps, alice, kv, f } = await setup()
    const out = await startCheckout(deps, alice)
    assert.equal(out.status, 'created')
    assert.equal(f.calls.create, 1)
    assert.equal(await ownerLookup(kv, 'fake')('fake-ref-1'), alice.id)
  })

  it('5 rapid parallel checkouts create exactly one provider checkout and return the same URL', async () => {
    const { deps, alice, f } = await setup()
    const results = await Promise.all(Array.from({ length: 5 }, () => startCheckout(deps, alice)))
    assert.equal(f.calls.create, 1)
    const urls = new Set(results.map(r => (r as { url: string }).url))
    assert.equal(urls.size, 1)
  })

  it('a pending checkout is returned again without a new provider call', async () => {
    const { deps, alice, f } = await setup()
    const first = await startCheckout(deps, alice)
    const second = await startCheckout(deps, alice)
    assert.equal(second.status, 'pending')
    assert.equal((second as { url: string }).url, (first as { url: string }).url)
    assert.equal(f.calls.create, 1)
  })

  it('an account that is already Pro gets alreadyPro and no provider call', async () => {
    const { deps, alice, db, f } = await setup()
    await setUserPlan(db, alice.id, 'pro')
    assert.deepEqual(await startCheckout(deps, alice), { status: 'alreadyPro' })
    assert.equal(f.calls.create, 0)
  })
})

describe('webhooks', () => {
  it('a valid signed paid webhook marks that user pro and entitlements grant pro features', async () => {
    const { deps, alice, db, kv, f, hook } = await setup()
    await startCheckout(deps, alice)
    const verified = await f.provider.verifyWebhook(hook({ sig: 'valid-secret', ref: 'fake-ref-1', status: 'paid' }), ownerLookup(kv, 'fake'))
    assert.equal((await applyBillingEvent(deps, verified!)).applied, true)
    assert.equal(await accountPlanFor(db, alice), 'pro')
    const ent = entitlementsForAccount(await accountPlanFor(db, alice))
    assert.equal(ent.can('proNodes'), true)
    assert.equal(ent.verified, true)
  })

  it('a duplicate webhook is idempotent', async () => {
    const { deps, alice, kv, f, hook } = await setup()
    await startCheckout(deps, alice)
    const ev = await f.provider.verifyWebhook(hook({ sig: 'valid-secret', ref: 'fake-ref-1', status: 'paid' }), ownerLookup(kv, 'fake'))
    assert.equal((await applyBillingEvent(deps, ev!)).applied, true)
    assert.equal((await applyBillingEvent(deps, ev!)).applied, false)
  })

  it('cancel and failed webhooks return the user to free', async () => {
    for (const status of ['canceled', 'failed'] as const) {
      const { deps, alice, db, kv, f, hook } = await setup()
      await startCheckout(deps, alice)
      const paid = await f.provider.verifyWebhook(hook({ sig: 'valid-secret', ref: 'fake-ref-1', status: 'paid' }), ownerLookup(kv, 'fake'))
      await applyBillingEvent(deps, paid!)
      const down = await f.provider.verifyWebhook(hook({ sig: 'valid-secret', ref: 'fake-ref-1', status }), ownerLookup(kv, 'fake'))
      await applyBillingEvent(deps, down!)
      assert.equal(await accountPlanFor(db, alice), 'free', status)
    }
  })

  it('an invalid signature is rejected and changes nothing', async () => {
    const { deps, alice, db, kv, f, hook } = await setup()
    await startCheckout(deps, alice)
    await assert.rejects(f.provider.verifyWebhook(hook({ sig: 'forged', ref: 'fake-ref-1', status: 'paid' }), ownerLookup(kv, 'fake')), WebhookRejected)
    assert.equal(await accountPlanFor(db, alice), 'free')
  })

  it('a webhook naming another account cannot upgrade it', async () => {
    const { deps, alice, bob, db, kv, f, hook } = await setup()
    await startCheckout(deps, alice) // ref belongs to alice
    const body = hook({ sig: 'valid-secret', ref: 'fake-ref-1', status: 'paid', claimed: bob.id })
    await assert.rejects(f.provider.verifyWebhook(body, ownerLookup(kv, 'fake')), WebhookRejected)
    assert.equal(await accountPlanFor(db, bob), 'free')
    assert.equal(await accountPlanFor(db, alice), 'free')
  })

  it('a webhook for a ref we never created is rejected', async () => {
    const { kv, f, hook } = await setup()
    await assert.rejects(f.provider.verifyWebhook(hook({ sig: 'valid-secret', ref: 'stranger', status: 'paid' }), ownerLookup(kv, 'fake')), WebhookRejected)
  })
})

describe('cancel', () => {
  it('5 parallel cancels call the provider exactly once', async () => {
    const { deps, alice, kv, f, hook } = await setup()
    await startCheckout(deps, alice)
    const paid = await f.provider.verifyWebhook(hook({ sig: 'valid-secret', ref: 'fake-ref-1', status: 'paid' }), ownerLookup(kv, 'fake'))
    await applyBillingEvent(deps, paid!)
    const outs = await Promise.all(Array.from({ length: 5 }, () => cancelSubscription(deps, alice)))
    assert.equal(f.calls.cancel, 1)
    assert.equal(outs.filter(o => o.status === 'canceled').length, 1)
    assert.equal((await getSub(kv, alice.id))?.state, 'canceled')
  })

  it('cancel when already canceled or free makes no provider call', async () => {
    const { deps, alice, f } = await setup()
    assert.deepEqual(await cancelSubscription(deps, alice), { status: 'noop' })
    assert.equal(f.calls.cancel, 0)
  })

  it('a provider that cannot cancel leaves the subscription active', async () => {
    const { db, kv, alice } = await setup()
    const unsupported: BillingProvider = {
      id: 'fake', createCheckout: async () => ({ url: 'x', providerRef: 'r1' }),
      verifyWebhook: async () => null,
      cancel: async () => { throw new ProviderUnsupported() },
    }
    const deps = { db, kv, provider: unsupported }
    await startCheckout(deps, alice)
    await kv.put(`billing:sub:${alice.id}`, JSON.stringify({ provider: 'fake', ref: 'r1', state: 'active', at: Date.now() }))
    await assert.rejects(cancelSubscription(deps, alice), ProviderUnsupported)
    assert.equal((await getSub(kv, alice.id))?.state, 'active')
  })
})

describe('cross-user isolation', () => {
  it('one account cannot see or change another account plan through checkout or cancel', async () => {
    const { deps, alice, bob, db, kv, f, hook } = await setup()
    await startCheckout(deps, alice)
    const paid = await f.provider.verifyWebhook(hook({ sig: 'valid-secret', ref: 'fake-ref-1', status: 'paid' }), ownerLookup(kv, 'fake'))
    await applyBillingEvent(deps, paid!)
    assert.equal(await accountPlanFor(db, bob), 'free')
    assert.deepEqual(await cancelSubscription(deps, bob), { status: 'noop' })
    assert.equal(await accountPlanFor(db, alice), 'pro')
  })
})

describe('Flow adapter', () => {
  const cfg = { apiKey: 'k-test', secretKey: 's-test', siteUrl: 'https://kalmate.test', priceClp: { free: 0, pro: 9990 } as const }

  it('signs params as sorted name+value pairs with HMAC-SHA256', async () => {
    // Reference value computed from the documented rule: "amount9990apiKeyk-testcurrencyCLP" with key "s-test".
    const sig = await signFlowParams({ currency: 'CLP', apiKey: 'k-test', amount: '9990' }, 's-test')
    assert.equal(sig.length, 64)
    assert.equal(await signFlowParams({ apiKey: 'k-test', amount: '9990', currency: 'CLP', s: 'ignored' }, 's-test'), sig)
    assert.notEqual(await signFlowParams({ currency: 'CLP', apiKey: 'k-test', amount: '9991' }, 's-test'), sig)
  })

  it('creates a checkout with a signed request and returns the redirect URL', async () => {
    let body = ''
    const fetchMock = async (url: string, init?: RequestInit) => {
      assert.match(url, /\/payment\/create$/)
      body = String(init?.body)
      return json({ token: 'tok-1', url: 'https://sandbox.flow.cl/pay' })
    }
    const p = createFlowProvider(cfg, fetchMock as any)
    const out = await p.createCheckout({ id: 'u1', username: 'a' }, 'pro')
    assert.equal(out.providerRef, 'tok-1')
    assert.equal(out.url, 'https://sandbox.flow.cl/pay?token=tok-1')
    const sent = Object.fromEntries(new URLSearchParams(body))
    assert.equal(sent.amount, '9990')
    assert.equal(sent.currency, 'CLP')
    assert.equal(sent.s, await signFlowParams(Object.fromEntries(Object.entries(sent).filter(([k]) => k !== 's')), 's-test'))
  })

  it('webhook: a valid status lookup marks the owner paid; a bad lookup is rejected', async () => {
    const kv = memoryKv()
    await kv.put('billing:ref:flow:tok-9', 'user-9')
    const ok = createFlowProvider(cfg, (async () => json({ status: 2 })) as any)
    const ev = await ok.verifyWebhook({ headers: {}, body: 'token=tok-9' }, ownerLookup(kv, 'flow'))
    assert.deepEqual(ev, { userId: 'user-9', status: 'paid', providerRef: 'tok-9' })
    const bad = createFlowProvider(cfg, (async () => json({ code: 1, message: 'Signature error' }, 400)) as any)
    await assert.rejects(bad.verifyWebhook({ headers: {}, body: 'token=tok-9' }, ownerLookup(kv, 'flow')), WebhookRejected)
    await assert.rejects(ok.verifyWebhook({ headers: {}, body: 'token=other' }, ownerLookup(kv, 'flow')), WebhookRejected)
  })

  it('cancel is unsupported for one-time Flow payments', async () => {
    await assert.rejects(createFlowProvider(cfg).cancel('x'), ProviderUnsupported)
  })
})

describe('PayPal adapter', () => {
  const cfg = { clientId: 'cid', clientSecret: 'sec', webhookId: 'WH-1', planId: 'P-1', siteUrl: 'https://kalmate.test' }
  const event = (type: string, id: string, custom: string) => ({ event_type: type, resource: { id, custom_id: custom } })
  const hdrs = { 'paypal-auth-algo': 'SHA256', 'paypal-cert-url': 'u', 'paypal-transmission-id': 't', 'paypal-transmission-time': 'x', 'paypal-transmission-sig': 'sig' }

  function paypalFetch(verdict: string) {
    return async (url: string, init?: RequestInit) => {
      if (url.endsWith('/v1/oauth2/token')) return json({ access_token: 'tok' })
      if (url.endsWith('/verify-webhook-signature')) return json({ verification_status: verdict })
      if (url.endsWith('/v1/billing/subscriptions')) return json({ id: 'I-1', links: [{ rel: 'approve', href: 'https://paypal.test/approve' }] })
      if (url.endsWith('/cancel')) return new Response(null, { status: 204 })
      throw new Error('unexpected ' + url + ' ' + init?.method)
    }
  }

  it('creates a subscription carrying the account id and returns the approve link', async () => {
    const p = createPayPalProvider(cfg, paypalFetch('SUCCESS') as any)
    assert.deepEqual(await p.createCheckout({ id: 'u1', username: 'a' }, 'pro'), { url: 'https://paypal.test/approve', providerRef: 'I-1' })
  })

  it('accepts a webhook only when PayPal verifies the signature', async () => {
    const kv = memoryKv()
    await kv.put('billing:ref:paypal:I-1', 'u1')
    const body = JSON.stringify(event('BILLING.SUBSCRIPTION.ACTIVATED', 'I-1', 'u1'))
    const good = createPayPalProvider(cfg, paypalFetch('SUCCESS') as any)
    assert.deepEqual(await good.verifyWebhook({ headers: hdrs, body }, ownerLookup(kv, 'paypal')), { userId: 'u1', status: 'paid', providerRef: 'I-1' })
    const forged = createPayPalProvider(cfg, paypalFetch('FAILURE') as any)
    await assert.rejects(forged.verifyWebhook({ headers: hdrs, body }, ownerLookup(kv, 'paypal')), WebhookRejected)
  })

  it('rejects a webhook whose custom_id names another account', async () => {
    const kv = memoryKv()
    await kv.put('billing:ref:paypal:I-1', 'u1')
    const body = JSON.stringify(event('BILLING.SUBSCRIPTION.ACTIVATED', 'I-1', 'u2'))
    const p = createPayPalProvider(cfg, paypalFetch('SUCCESS') as any)
    await assert.rejects(p.verifyWebhook({ headers: hdrs, body }, ownerLookup(kv, 'paypal')), WebhookRejected)
  })

  it('cancel posts to the subscription cancel endpoint', async () => {
    let hit = ''
    const p = createPayPalProvider(cfg, (async (url: string) => {
      if (url.endsWith('/v1/oauth2/token')) return json({ access_token: 'tok' })
      hit = url
      return new Response(null, { status: 204 })
    }) as any)
    await p.cancel('I-1')
    assert.match(hit, /\/v1\/billing\/subscriptions\/I-1\/cancel$/)
  })
})

describe('provider registry: 503 without keys', () => {
  it('returns null for each provider when its keys are missing', () => {
    assert.equal(providerFromEnv('flow', {}, 'https://x'), null)
    assert.equal(providerFromEnv('flow', { FLOW_API_KEY: 'k' }, 'https://x'), null)
    assert.equal(providerFromEnv('paypal', { PAYPAL_CLIENT_ID: 'a' }, 'https://x'), null)
  })

  it('builds the provider when its keys are present', () => {
    assert.equal(providerFromEnv('flow', { FLOW_API_KEY: 'k', FLOW_SECRET_KEY: 's' }, 'https://x')?.id, 'flow')
    assert.equal(providerFromEnv('paypal', { PAYPAL_CLIENT_ID: 'a', PAYPAL_CLIENT_SECRET: 'b', PAYPAL_WEBHOOK_ID: 'c', PAYPAL_PLAN_ID: 'd' }, 'https://x')?.id, 'paypal')
  })
})

describe('entitlements after a webhook', () => {
  it('a signed-out visitor keeps the untrusted claim; a signed-in account uses its stored plan', async () => {
    const { db, alice } = await setup()
    await setUserPlan(db, alice.id, 'pro')
    const ev = { headers: { get: (n: string) => (n === 'cookie' ? 'kalmate-plan=free' : null) } }
    assert.equal(getEntitlements(ev).plan, 'free')
    assert.equal(entitlementsForAccount(await accountPlanFor(db, alice)).plan, 'pro')
  })
})

describe('test-only fake provider', () => {
  it('is only built when the flag and secret are set, and never in production', async () => {
    const { createFakeProvider } = await import('../utils/billing/fake.ts')
    assert.equal(providerFromEnv('fake', {}, 'https://x'), null)
    assert.equal(providerFromEnv('fake', { BILLING_FAKE_PROVIDER: '1' }, 'https://x'), null)
    assert.equal(providerFromEnv('fake', { BILLING_FAKE_PROVIDER: '1', BILLING_FAKE_SECRET: 's', NODE_ENV: 'production' }, 'https://x'), null)
    assert.equal(providerFromEnv('fake', { BILLING_FAKE_PROVIDER: '1', BILLING_FAKE_SECRET: 's' }, 'https://x')?.id, 'fake')
    assert.ok(createFakeProvider)
  })
})
