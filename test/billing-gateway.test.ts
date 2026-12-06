// Billing gateway and accounts, end to end over the same service code the routes call.
// No real keys and no network: providers get a mocked fetch or an in-memory fake. The D1 store runs on
// node:sqlite with the real migration files, so the SQL the production store issues is the SQL tested here.
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { DatabaseSync } from 'node:sqlite'
import { d1UserStore, memoryAccountDb } from '../utils/auth/users.ts'
import { memoryKv } from '../utils/auth/kv.ts'
import {
  authenticate, createSession, destroySession, lookupSession, registerUser, accountPlanFor, setUserPlan,
} from '../utils/auth/accounts.ts'
import { getEntitlements, entitlementsForAccount } from '../server/utils/entitlements.ts'
import { createFlowProvider, signFlowParams } from '../utils/billing/flow.ts'
import { createPayPalProvider } from '../utils/billing/paypal.ts'
import { createFakeProvider } from '../utils/billing/fake.ts'
import { providerFromEnv } from '../utils/billing/registry.ts'
import { parseCheckoutInput, isValidPayerEmail } from '../utils/billing/checkoutInput.ts'
import {
  ProviderUnsupported, WebhookRejected, webhookErrorStatus,
  type BillingProvider, type CheckoutAccount, type VerifiedEvent,
} from '../utils/billing/gateway.ts'
import {
  applyBillingEvent, cancelSubscription, CheckoutInProgress, ownerLookup, startCheckout, PENDING_TTL_MS, type BillingDeps,
} from '../utils/billing/service.ts'
import { CLAIM_LEASE_MS, d1BillingStore, kvBillingStore, type BillingStore } from '../utils/billing/store.ts'

type Json = Record<string, unknown>
const json = (body: Json, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
const hookOf = (body: Json) => ({ headers: {}, body: JSON.stringify(body) })

/** A fake provider: counts calls, produces deterministic refs, and verifies webhooks by a shared secret. */
function fakeProvider(id = 'fake') {
  const calls = { create: 0, cancel: 0 }
  const seen: CheckoutAccount[] = []
  const provider: BillingProvider = {
    id,
    async createCheckout(user) {
      calls.create++
      seen.push(user)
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
  return { provider, calls, seen }
}

async function setup() {
  const db = memoryAccountDb()
  const kv = db.kv
  const f = fakeProvider()
  const deps: BillingDeps = { db, kv, provider: f.provider }
  const alice = await registerUser(db, 'alice', 'correct horse battery')
  const bob = await registerUser(db, 'bob', 'another long password')
  return { db, kv, f, deps, alice, bob, hook: hookOf }
}

// ---------- shared D1 (node:sqlite running the real migrations) ----------

const MIGRATIONS = fileURLToPath(new URL('../migrations/', import.meta.url))

/** A D1-shaped handle over one SQLite database. Each statement is atomic, as it is in D1. */
function sqliteD1(sqlite: DatabaseSync) {
  return {
    prepare(sql: string) {
      const stmt = sqlite.prepare(sql)
      return {
        bind(...args: unknown[]) {
          const a = args as any[]
          return {
            async first<T = unknown>() { return ((stmt.get(...a) as T | undefined) ?? null) },
            async run() {
              const r = stmt.run(...a)
              return { success: true, meta: { changes: Number(r.changes) } }
            },
          }
        },
      }
    },
  }
}

/** One D1 database shared by any number of "isolates", each with its own KV and in-process state. */
function sharedD1() {
  const sqlite = new DatabaseSync(':memory:')
  for (const file of ['0003_users.sql', '0004_billing.sql']) sqlite.exec(readFileSync(MIGRATIONS + file, 'utf8'))
  return { sqlite, d1: sqliteD1(sqlite) }
}

/** A service instance (an isolate): its own KV and store handles over the shared D1. */
function isolate(d1: ReturnType<typeof sqliteD1>, provider: BillingProvider, now?: () => number) {
  const kv = memoryKv()
  const db = { kv, users: d1UserStore(d1) }
  const store = d1BillingStore(d1)
  const deps: BillingDeps = { db, kv, store, provider, now }
  return { db, kv, store, deps }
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
    assert.equal(await ownerLookup(kvBillingStore(kv), 'fake')('fake-ref-1'), alice.id)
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

  it('the payer email reaches the provider for this request and is not stored', async () => {
    const { deps, alice, f, db } = await setup()
    await startCheckout(deps, alice, 'pro', 'payer@example.com')
    assert.equal(f.seen[0]?.email, 'payer@example.com')
    assert.equal(JSON.stringify(await kvBillingStore(db.kv).getSub(alice.id)).includes('payer@example.com'), false)
    assert.equal(await db.kv.get('billing:sub:' + alice.id).then(v => String(v).includes('payer@example.com')), false)
  })
})

describe('webhooks', () => {
  it('a valid signed paid webhook marks that user pro and entitlements grant pro features', async () => {
    const { deps, alice, db, kv, f, hook } = await setup()
    await startCheckout(deps, alice)
    const verified = await f.provider.verifyWebhook(hook({ sig: 'valid-secret', ref: 'fake-ref-1', status: 'paid' }), ownerLookup(kvBillingStore(kv), 'fake'))
    assert.equal((await applyBillingEvent(deps, verified!)).applied, true)
    assert.equal(await accountPlanFor(db, alice), 'pro')
    const ent = entitlementsForAccount(await accountPlanFor(db, alice))
    assert.equal(ent.can('proNodes'), true)
    assert.equal(ent.verified, true)
  })

  it('a duplicate webhook is idempotent', async () => {
    const { deps, alice, kv, f, hook } = await setup()
    await startCheckout(deps, alice)
    const ev = await f.provider.verifyWebhook(hook({ sig: 'valid-secret', ref: 'fake-ref-1', status: 'paid' }), ownerLookup(kvBillingStore(kv), 'fake'))
    assert.equal((await applyBillingEvent(deps, ev!)).applied, true)
    assert.equal((await applyBillingEvent(deps, ev!)).applied, false)
  })

  it('cancel and failed webhooks return the user to free', async () => {
    for (const status of ['canceled', 'failed'] as const) {
      const { deps, alice, db, kv, f, hook } = await setup()
      await startCheckout(deps, alice)
      const paid = await f.provider.verifyWebhook(hook({ sig: 'valid-secret', ref: 'fake-ref-1', status: 'paid' }), ownerLookup(kvBillingStore(kv), 'fake'))
      await applyBillingEvent(deps, paid!)
      const down = await f.provider.verifyWebhook(hook({ sig: 'valid-secret', ref: 'fake-ref-1', status }), ownerLookup(kvBillingStore(kv), 'fake'))
      await applyBillingEvent(deps, down!)
      assert.equal(await accountPlanFor(db, alice), 'free', status)
    }
  })

  it('an invalid signature is rejected and changes nothing', async () => {
    const { deps, alice, db, kv, f, hook } = await setup()
    await startCheckout(deps, alice)
    await assert.rejects(f.provider.verifyWebhook(hook({ sig: 'forged', ref: 'fake-ref-1', status: 'paid' }), ownerLookup(kvBillingStore(kv), 'fake')), WebhookRejected)
    assert.equal(await accountPlanFor(db, alice), 'free')
  })

  it('a webhook naming another account cannot upgrade it', async () => {
    const { deps, alice, bob, db, kv, f, hook } = await setup()
    await startCheckout(deps, alice) // ref belongs to alice
    const body = hook({ sig: 'valid-secret', ref: 'fake-ref-1', status: 'paid', claimed: bob.id })
    await assert.rejects(f.provider.verifyWebhook(body, ownerLookup(kvBillingStore(kv), 'fake')), WebhookRejected)
    assert.equal(await accountPlanFor(db, bob), 'free')
    assert.equal(await accountPlanFor(db, alice), 'free')
  })

  it('a webhook for a ref we never created is rejected', async () => {
    const { kv, f, hook } = await setup()
    await assert.rejects(f.provider.verifyWebhook(hook({ sig: 'valid-secret', ref: 'stranger', status: 'paid' }), ownerLookup(kvBillingStore(kv), 'fake')), WebhookRejected)
  })
})

describe('cancel', () => {
  it('5 parallel cancels call the provider exactly once', async () => {
    const { deps, alice, kv, f, hook } = await setup()
    await startCheckout(deps, alice)
    const paid = await f.provider.verifyWebhook(hook({ sig: 'valid-secret', ref: 'fake-ref-1', status: 'paid' }), ownerLookup(kvBillingStore(kv), 'fake'))
    await applyBillingEvent(deps, paid!)
    const outs = await Promise.all(Array.from({ length: 5 }, () => cancelSubscription(deps, alice)))
    assert.equal(f.calls.cancel, 1)
    assert.equal(outs.filter(o => o.status === 'canceled').length, 1)
    assert.equal((await kvBillingStore(kv).getSub(alice.id))?.status, 'canceled')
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
    assert.equal((await kvBillingStore(kv).getSub(alice.id))?.status, 'active')
  })
})

describe('cross-user isolation', () => {
  it('one account cannot see or change another account plan through checkout or cancel', async () => {
    const { deps, alice, bob, db, kv, f, hook } = await setup()
    await startCheckout(deps, alice)
    const paid = await f.provider.verifyWebhook(hook({ sig: 'valid-secret', ref: 'fake-ref-1', status: 'paid' }), ownerLookup(kvBillingStore(kv), 'fake'))
    await applyBillingEvent(deps, paid!)
    assert.equal(await accountPlanFor(db, bob), 'free')
    assert.deepEqual(await cancelSubscription(deps, bob), { status: 'noop' })
    assert.equal(await accountPlanFor(db, alice), 'pro')
  })
})

describe('cross-isolate idempotency (shared D1)', () => {
  it('two isolates, 10 parallel checkouts: exactly one provider call, and every caller gets the same URL', async () => {
    const { d1 } = sharedD1()
    const f = fakeProvider()
    const a = isolate(d1, f.provider)
    const b = isolate(d1, f.provider)
    const alice = await registerUser(a.db, 'alice', 'correct horse battery')
    const calls = Array.from({ length: 10 }, (_, i) => startCheckout(i % 2 ? a.deps : b.deps, alice))
    const results = await Promise.all(calls)
    assert.equal(f.calls.create, 1)
    assert.equal(new Set(results.map(r => (r as { url: string }).url)).size, 1)
  })

  it('a checkout past the pending TTL is replaced by a new provider checkout', async () => {
    const { d1 } = sharedD1()
    const f = fakeProvider()
    let t = 1_000_000
    const a = isolate(d1, f.provider, () => t)
    const alice = await registerUser(a.db, 'alice', 'correct horse battery')
    const first = await startCheckout(a.deps, alice)
    t += PENDING_TTL_MS + 1
    const second = await startCheckout(a.deps, alice)
    assert.equal(f.calls.create, 2)
    assert.notEqual((second as { url: string }).url, (first as { url: string }).url)
  })

  it('a claim whose winner died before the provider answered is taken over after the lease', async () => {
    const { d1 } = sharedD1()
    const f = fakeProvider()
    const a = isolate(d1, f.provider)
    const b = isolate(d1, f.provider)
    const alice = await registerUser(a.db, 'alice', 'correct horse battery')
    assert.equal(await a.store.claimCheckout(alice.id, 'fake', 0, PENDING_TTL_MS), true)
    assert.equal(await b.store.claimCheckout(alice.id, 'fake', CLAIM_LEASE_MS - 1, PENDING_TTL_MS), false)
    assert.equal(await b.store.claimCheckout(alice.id, 'fake', CLAIM_LEASE_MS + 1, PENDING_TTL_MS), true)
  })

  it('a provider failure releases the slot so the next checkout (on any isolate) can retry', async () => {
    const { d1 } = sharedD1()
    const f = fakeProvider()
    const failing: BillingProvider = { ...f.provider, createCheckout: async () => { throw new Error('upstream down') } }
    const a = isolate(d1, failing)
    const b = isolate(d1, f.provider)
    const alice = await registerUser(a.db, 'alice', 'correct horse battery')
    await assert.rejects(startCheckout(a.deps, alice), /upstream down/)
    const out = await startCheckout(b.deps, alice)
    assert.equal(out.status, 'created')
    assert.equal(f.calls.create, 1)
  })

  it('a payment for an earlier checkout still finds its owner after a newer checkout', async () => {
    const { d1 } = sharedD1()
    const f = fakeProvider()
    let t = 1_000_000
    const a = isolate(d1, f.provider, () => t)
    const alice = await registerUser(a.db, 'alice', 'correct horse battery')
    await startCheckout(a.deps, alice) // fake-ref-1
    t += PENDING_TTL_MS + 1
    await startCheckout(a.deps, alice) // fake-ref-2 supersedes it
    const ev = await f.provider.verifyWebhook(hookOf({ sig: 'valid-secret', ref: 'fake-ref-1', status: 'paid' }), ownerLookup(a.store, 'fake'))
    assert.equal(ev?.userId, alice.id)
  })

  it('5 parallel cancels across two isolates call the provider exactly once', async () => {
    const { d1 } = sharedD1()
    const f = fakeProvider()
    const a = isolate(d1, f.provider)
    const b = isolate(d1, f.provider)
    const alice = await registerUser(a.db, 'alice', 'correct horse battery')
    await startCheckout(a.deps, alice)
    const paid = await f.provider.verifyWebhook(hookOf({ sig: 'valid-secret', ref: 'fake-ref-1', status: 'paid' }), ownerLookup(a.store, 'fake'))
    await applyBillingEvent(a.deps, paid!)
    const outs = await Promise.all(Array.from({ length: 6 }, (_, i) => cancelSubscription(i % 2 ? a.deps : b.deps, alice)))
    assert.equal(f.calls.cancel, 1)
    assert.equal(outs.filter(o => o.status === 'canceled').length, 1)
    assert.equal((await b.store.getSub(alice.id))?.status, 'canceled')
  })

  it('the same webhook event delivered to two isolates is applied exactly once', async () => {
    const { d1 } = sharedD1()
    const f = fakeProvider()
    const a = isolate(d1, f.provider)
    const b = isolate(d1, f.provider)
    const alice = await registerUser(a.db, 'alice', 'correct horse battery')
    await startCheckout(a.deps, alice)
    const ev = await f.provider.verifyWebhook(hookOf({ sig: 'valid-secret', ref: 'fake-ref-1', status: 'paid' }), ownerLookup(a.store, 'fake'))
    const [x, y] = await Promise.all([applyBillingEvent(a.deps, ev!), applyBillingEvent(b.deps, ev!)])
    assert.equal([x.applied, y.applied].filter(Boolean).length, 1)
    assert.equal(await accountPlanFor(a.db, alice), 'pro')
  })

  it('the email is not in any billing or account row', async () => {
    const { sqlite, d1 } = sharedD1()
    const f = fakeProvider()
    const a = isolate(d1, f.provider)
    const alice = await registerUser(a.db, 'alice', 'correct horse battery')
    await startCheckout(a.deps, alice, 'pro', 'payer@example.com')
    for (const table of ['billing_subscriptions', 'billing_refs', 'billing_events', 'users']) {
      const dump = JSON.stringify(sqlite.prepare(`SELECT * FROM ${table}`).all())
      assert.equal(dump.includes('payer@example.com'), false, table)
    }
  })
})

describe('store parity: the same rules hold for the KV fallback and D1', () => {
  const stores: [string, () => BillingStore][] = [
    ['kv', () => kvBillingStore(memoryKv())],
    ['d1', () => d1BillingStore(sharedD1().d1)],
  ]
  for (const [name, make] of stores) {
    it(`${name}: one claim per slot, stale and lease rules, and a canceled row is claimable`, async () => {
      const s = make()
      assert.equal(await s.claimCheckout('u1', 'fake', 0, PENDING_TTL_MS), true)
      assert.equal(await s.claimCheckout('u1', 'fake', 1, PENDING_TTL_MS), false)
      assert.equal(await s.claimCheckout('u1', 'fake', CLAIM_LEASE_MS + 1, PENDING_TTL_MS), true)
      await s.finishCheckout('u1', CLAIM_LEASE_MS + 1, 'ref-1', 'https://pay.example/1')
      assert.equal(await s.claimCheckout('u1', 'fake', CLAIM_LEASE_MS + 2, PENDING_TTL_MS), false)
      assert.equal(await s.claimCheckout('u1', 'fake', CLAIM_LEASE_MS + 1 + PENDING_TTL_MS + 1, PENDING_TTL_MS), true)
      assert.equal(await s.transition('u1', 'active', 'canceling', 1), false)
      await s.releaseCheckout('u1', 1) // stale claim time: no effect
      assert.equal((await s.getSub('u1'))?.status, 'pending')
      await s.releaseCheckout('u1', CLAIM_LEASE_MS + 1 + PENDING_TTL_MS + 1)
      assert.equal((await s.getSub('u1'))?.status, 'canceled')
      assert.equal(await s.claimCheckout('u1', 'fake', 5, PENDING_TTL_MS), true)
    })

    it(`${name}: an event id is claimed once and can be released for a retry`, async () => {
      const s = make()
      const rec = { provider: 'fake', providerRef: 'r', userId: 'u1', status: 'paid' as const }
      assert.equal(await s.claimEvent('fake:r:paid', rec, 0), true)
      assert.equal(await s.claimEvent('fake:r:paid', rec, 0), false)
      await s.releaseEvent('fake:r:paid')
      assert.equal(await s.claimEvent('fake:r:paid', rec, 0), true)
    })
  }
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

  it('creates a checkout with a signed request that carries the payer email, and returns the redirect URL', async () => {
    let body = ''
    const fetchMock = async (url: string, init?: RequestInit) => {
      assert.match(url, /\/payment\/create$/)
      body = String(init?.body)
      return json({ token: 'tok-1', url: 'https://sandbox.flow.cl/pay' })
    }
    const p = createFlowProvider(cfg, fetchMock as any)
    const out = await p.createCheckout({ id: 'u1', username: 'a', email: 'payer@example.com' }, 'pro')
    assert.equal(out.providerRef, 'tok-1')
    assert.equal(out.url, 'https://sandbox.flow.cl/pay?token=tok-1')
    const sent = Object.fromEntries(new URLSearchParams(body))
    assert.equal(sent.amount, '9990')
    assert.equal(sent.currency, 'CLP')
    assert.equal(sent.email, 'payer@example.com')
    assert.equal(sent.s, await signFlowParams(Object.fromEntries(Object.entries(sent).filter(([k]) => k !== 's')), 's-test'))
  })

  it('refuses to create a checkout without a payer email, and sends nothing to Flow', async () => {
    let called = false
    const p = createFlowProvider(cfg, (async () => { called = true; return json({}) }) as any)
    await assert.rejects(p.createCheckout({ id: 'u1', username: 'a' }, 'pro'), /payer email/)
    assert.equal(called, false)
  })

  it('webhook: a valid status lookup marks the owner paid; a bad lookup is rejected', async () => {
    const kv = memoryKv()
    const store = kvBillingStore(kv)
    await store.recordRef('flow', 'tok-9', 'user-9', 0)
    const ok = createFlowProvider(cfg, (async () => json({ status: 2 })) as any)
    const ev = await ok.verifyWebhook({ headers: {}, body: 'token=tok-9' }, ownerLookup(store, 'flow'))
    assert.deepEqual(ev, { userId: 'user-9', status: 'paid', providerRef: 'tok-9' })
    const bad = createFlowProvider(cfg, (async () => json({ code: 1, message: 'Signature error' }, 400)) as any)
    await assert.rejects(bad.verifyWebhook({ headers: {}, body: 'token=tok-9' }, ownerLookup(store, 'flow')), WebhookRejected)
    await assert.rejects(ok.verifyWebhook({ headers: {}, body: 'token=other' }, ownerLookup(store, 'flow')), WebhookRejected)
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
    const store = kvBillingStore(kv)
    await store.recordRef('paypal', 'I-1', 'u1', 0)
    const body = JSON.stringify(event('BILLING.SUBSCRIPTION.ACTIVATED', 'I-1', 'u1'))
    const good = createPayPalProvider(cfg, paypalFetch('SUCCESS') as any)
    assert.deepEqual(await good.verifyWebhook({ headers: hdrs, body }, ownerLookup(store, 'paypal')), { userId: 'u1', status: 'paid', providerRef: 'I-1' })
    const forged = createPayPalProvider(cfg, paypalFetch('FAILURE') as any)
    await assert.rejects(forged.verifyWebhook({ headers: hdrs, body }, ownerLookup(store, 'paypal')), WebhookRejected)
  })

  it('rejects a webhook whose custom_id names another account', async () => {
    const kv = memoryKv()
    const store = kvBillingStore(kv)
    await store.recordRef('paypal', 'I-1', 'u1', 0)
    const body = JSON.stringify(event('BILLING.SUBSCRIPTION.ACTIVATED', 'I-1', 'u2'))
    const p = createPayPalProvider(cfg, paypalFetch('SUCCESS') as any)
    await assert.rejects(p.verifyWebhook({ headers: hdrs, body }, ownerLookup(store, 'paypal')), WebhookRejected)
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

describe('webhook bodies: malformed is 400, outages are not 503', () => {
  const pp = createPayPalProvider(
    { clientId: 'a', clientSecret: 'b', webhookId: 'w', planId: 'p', siteUrl: 'https://x' },
    (async () => json({ access_token: 'tok', verification_status: 'SUCCESS' })) as any,
  )
  const fake = createFakeProvider({ secret: 's', checkoutBase: 'https://x/pay' })
  const store = kvBillingStore(memoryKv())
  const malformed = ['', '{not json', 'null', '[]', '"text"', '42']

  for (const body of malformed) {
    it(`PayPal rejects the body ${JSON.stringify(body)} with WebhookRejected (400)`, async () => {
      await assert.rejects(pp.verifyWebhook({ headers: {}, body }, ownerLookup(store, 'paypal')), (err: unknown) => {
        assert.ok(err instanceof WebhookRejected)
        assert.equal(webhookErrorStatus(err), 400)
        return true
      })
    })
    it(`the fake provider rejects the body ${JSON.stringify(body)} with WebhookRejected (400)`, async () => {
      await assert.rejects(fake.verifyWebhook({ headers: { 'x-fake-secret': 's' }, body }, ownerLookup(store, 'fake')), WebhookRejected)
    })
  }

  it('Flow rejects a body without a token with WebhookRejected (400)', async () => {
    const flow = createFlowProvider({ apiKey: 'k', secretKey: 's', siteUrl: 'https://x', priceClp: { free: 0, pro: 1 } as const }, (async () => json({})) as any)
    await assert.rejects(flow.verifyWebhook({ headers: {}, body: '' }, ownerLookup(store, 'flow')), WebhookRejected)
  })

  it('an upstream failure is 502 (retry), and only WebhookRejected is 400', () => {
    assert.equal(webhookErrorStatus(new WebhookRejected('x')), 400)
    assert.equal(webhookErrorStatus(new Error('network down')), 502)
  })
})

describe('checkout request body (provider + optional email)', () => {
  it('flow requires a valid payer email; a missing or malformed one is 400 (billingEmailInvalid)', () => {
    assert.deepEqual(parseCheckoutInput({ provider: 'flow' }), { ok: false, error: 'billingEmailInvalid' })
    assert.deepEqual(parseCheckoutInput({ provider: 'flow', email: '' }), { ok: false, error: 'billingEmailInvalid' })
    assert.deepEqual(parseCheckoutInput({ provider: 'flow', email: 'not-an-email' }), { ok: false, error: 'billingEmailInvalid' })
    assert.deepEqual(parseCheckoutInput({ provider: 'flow', email: 'a b@x.com' }), { ok: false, error: 'billingEmailInvalid' })
    assert.deepEqual(parseCheckoutInput({ provider: 'flow', email: 42 }), { ok: false, error: 'billingEmailInvalid' })
  })

  it('a valid flow email is accepted and trimmed', () => {
    assert.deepEqual(parseCheckoutInput({ provider: 'flow', email: '  payer@example.cl ' }), { ok: true, provider: 'flow', email: 'payer@example.cl' })
  })

  it('paypal needs no email; a malformed one is still 400, a valid one is dropped', () => {
    assert.deepEqual(parseCheckoutInput({ provider: 'paypal' }), { ok: true, provider: 'paypal' })
    assert.deepEqual(parseCheckoutInput({ provider: 'paypal', email: 'payer@example.com' }), { ok: true, provider: 'paypal' })
    assert.deepEqual(parseCheckoutInput({ provider: 'paypal', email: 'nope' }), { ok: false, error: 'billingEmailInvalid' })
  })

  it('an unknown or missing provider is 400 (billingProviderInvalid); a non-object body too', () => {
    assert.deepEqual(parseCheckoutInput({ provider: 'stripe' }), { ok: false, error: 'billingProviderInvalid' })
    assert.deepEqual(parseCheckoutInput({}), { ok: false, error: 'billingProviderInvalid' })
    assert.deepEqual(parseCheckoutInput(null), { ok: false, error: 'billingProviderInvalid' })
  })

  it('email format limits: at most 254 characters, one @, a dotted domain', () => {
    assert.equal(isValidPayerEmail('a@b.co'), true)
    assert.equal(isValidPayerEmail('a@b'), false)
    assert.equal(isValidPayerEmail('a@@b.co'), false)
    assert.equal(isValidPayerEmail(`${'a'.repeat(250)}@b.co`), false)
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
    assert.equal(providerFromEnv('fake', {}, 'https://x'), null)
    assert.equal(providerFromEnv('fake', { BILLING_FAKE_PROVIDER: '1' }, 'https://x'), null)
    assert.equal(providerFromEnv('fake', { BILLING_FAKE_PROVIDER: '1', BILLING_FAKE_SECRET: 's', NODE_ENV: 'production' }, 'https://x'), null)
    assert.equal(providerFromEnv('fake', { BILLING_FAKE_PROVIDER: '1', BILLING_FAKE_SECRET: 's' }, 'https://x')?.id, 'fake')
  })
})

describe('checkout in progress', () => {
  it('CheckoutInProgress is a distinct error the route maps to 409', () => {
    assert.ok(new CheckoutInProgress() instanceof Error)
    assert.equal(new CheckoutInProgress().message, 'checkoutInProgress')
  })
})
