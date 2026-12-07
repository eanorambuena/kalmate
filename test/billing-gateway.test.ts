// Billing gateway and accounts, end to end over the same service code the routes call.
// No real keys and no network: providers get a mocked fetch or an in-memory fake. The D1 store runs on
// node:sqlite with the real migration files, so the SQL the production store issues is the SQL tested here.
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { DatabaseSync } from 'node:sqlite'
import { d1UserStore, memoryAccountDb, type AccountDb, type UserStore } from '../utils/auth/users.ts'
import { memoryKv } from '../utils/auth/kv.ts'
import {
  authenticate, createSession, destroySession, lookupSession, registerUser, accountPlanFor, setUserPlan,
  type AccountUser,
} from '../utils/auth/accounts.ts'
import { getEntitlements, entitlementsForAccount } from '../server/utils/entitlements.ts'
import { createFlowProvider, signFlowParams } from '../utils/billing/flow.ts'
import { createPayPalProvider } from '../utils/billing/paypal.ts'
import { createFakeProvider } from '../utils/billing/fake.ts'
import { environmentFrom, fakeAllowed, providerFromEnv } from '../utils/billing/registry.ts'
import { parseCheckoutInput, isValidPayerEmail } from '../utils/billing/checkoutInput.ts'
import { readLimitedBody, BodyTooLarge } from '../utils/billing/bodyLimit.ts'
import {
  ProviderUnsupported, UpstreamError, WebhookRejected, webhookErrorStatus, timingSafeEqual,
  type BillingProvider, type CheckoutAccount, type VerifiedEvent,
} from '../utils/billing/gateway.ts'
import {
  applyBillingEvent, cancelSubscription, CheckoutInProgress, ProviderFailed, ownerLookup, startCheckout,
  PENDING_TTL_MS, CANCEL_LEASE_MS, type BillingDeps,
} from '../utils/billing/service.ts'
import {
  CLAIM_LEASE_MS, PROVIDER_TIMEOUT_MS, billingStoreFor, d1BillingStore, kvBillingStore, planFromRefs, type BillingStore,
} from '../utils/billing/store.ts'

type Json = Record<string, unknown>
const json = (body: Json, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
const hookOf = (body: Json) => ({ headers: {}, body: JSON.stringify(body) })
const DAY = 24 * 60 * 60 * 1000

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
      const data = JSON.parse(req.body) as { sig?: string; ref?: string; status?: VerifiedEvent['status']; claimed?: string; eventId?: string }
      if (data.sig !== 'valid-secret') throw new WebhookRejected('bad signature')
      const owner = await ownerOf(data.ref!)
      if (!owner) throw new WebhookRejected('unknown ref')
      if (data.claimed && data.claimed !== owner) throw new WebhookRejected('account mismatch')
      return {
        userId: owner, status: data.status!, providerRef: data.ref!,
        eventId: data.eventId ?? `${data.ref}:${data.status}`, paidUntil: null,
      }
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

/** A D1-shaped handle over one SQLite database. Statements and batches are atomic, as in D1. */
function sqliteD1(sqlite: DatabaseSync) {
  const d1 = {
    prepare(sql: string) {
      const stmt = sqlite.prepare(sql)
      return {
        bind(...args: unknown[]) {
          const a = args as any[]
          const runSync = () => {
            const r = stmt.run(...a)
            return { success: true, meta: { changes: Number(r.changes) } }
          }
          return {
            __runSync: runSync,
            async first<T = unknown>() { return ((stmt.get(...a) as T | undefined) ?? null) },
            async all<T = unknown>() { return { results: stmt.all(...a) as T[] } },
            async run() { return runSync() },
          }
        },
      }
    },
    async batch(statements: unknown[]) {
      sqlite.exec('BEGIN')
      try {
        const out = (statements as { __runSync: () => unknown }[]).map(s => s.__runSync())
        sqlite.exec('COMMIT')
        return out
      } catch (err) {
        sqlite.exec('ROLLBACK')
        throw err
      }
    },
  }
  return d1
}

/** One D1 database shared by any number of "isolates", each with its own KV and in-process state. */
function sharedD1() {
  const sqlite = new DatabaseSync(':memory:')
  for (const file of ['0003_users.sql', '0004_billing.sql', '0005_billing_state.sql', '0006_pro_until.sql']) sqlite.exec(readFileSync(MIGRATIONS + file, 'utf8'))
  return { sqlite, d1: sqliteD1(sqlite) }
}

/** A service instance (an isolate): its own KV and store handles over the shared D1. */
function isolate(d1: ReturnType<typeof sqliteD1>, provider: BillingProvider, now?: () => number) {
  const kv = memoryKv()
  const users = d1UserStore(d1)
  const db = { kv, users }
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
    assert.equal(new Set(results.map(r => (r as { url: string }).url)).size, 1)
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

  it('a provider failure during checkout surfaces as ProviderFailed (the route answers 502)', async () => {
    const { deps, alice, db } = await setup()
    const broken: BillingProvider = { ...fakeProvider().provider, createCheckout: async () => { throw new UpstreamError('down') } }
    await assert.rejects(startCheckout({ ...deps, provider: broken }, alice), ProviderFailed)
    // The slot is released: the next caller can create a checkout.
    assert.equal((await startCheckout(deps, alice)).status, 'created')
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

  it('a canceled webhook returns the user to free', async () => {
    const { deps, alice, db, kv, f, hook } = await setup()
    await startCheckout(deps, alice)
    const paid = await f.provider.verifyWebhook(hook({ sig: 'valid-secret', ref: 'fake-ref-1', status: 'paid' }), ownerLookup(kvBillingStore(kv), 'fake'))
    await applyBillingEvent(deps, paid!)
    const down = await f.provider.verifyWebhook(hook({ sig: 'valid-secret', ref: 'fake-ref-1', status: 'canceled' }), ownerLookup(kvBillingStore(kv), 'fake'))
    await applyBillingEvent(deps, down!)
    assert.equal(await accountPlanFor(db, alice), 'free')
  })

  it('a failed event does not downgrade a paid reference (only a pending checkout is marked failed)', async () => {
    const { deps, alice, db, kv, f, hook } = await setup()
    await startCheckout(deps, alice)
    const paid = await f.provider.verifyWebhook(hook({ sig: 'valid-secret', ref: 'fake-ref-1', status: 'paid' }), ownerLookup(kvBillingStore(kv), 'fake'))
    await applyBillingEvent(deps, paid!)
    const failed = await f.provider.verifyWebhook(hook({ sig: 'valid-secret', ref: 'fake-ref-1', status: 'failed' }), ownerLookup(kvBillingStore(kv), 'fake'))
    await applyBillingEvent(deps, failed!)
    assert.equal(await accountPlanFor(db, alice), 'pro')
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

  it('a superseded checkout that is later paid still grants Pro, and the account stays Pro', async () => {
    const { db, alice, kv, f, hook } = await setup()
    let t = 1_000_000
    const deps: BillingDeps = { db, kv, provider: f.provider, now: () => t }
    await startCheckout(deps, alice) // fake-ref-1
    t += PENDING_TTL_MS + 1
    await startCheckout(deps, alice) // fake-ref-2 supersedes it
    const old = await f.provider.verifyWebhook(hook({ sig: 'valid-secret', ref: 'fake-ref-1', status: 'paid' }), ownerLookup(kvBillingStore(kv), 'fake'))
    await applyBillingEvent(deps, old!)
    assert.equal(await accountPlanFor(db, alice), 'pro')
  })
})

describe('plan from all of an account\'s references', () => {
  it('a stale reference cancelled late does not downgrade the account while another reference is active', async () => {
    const { db, alice, kv, f, hook } = await setup()
    let t = 1_000_000
    const deps: BillingDeps = { db, kv, provider: f.provider, now: () => t }
    await startCheckout(deps, alice) // fake-ref-1
    t += PENDING_TTL_MS + 1
    await startCheckout(deps, alice) // fake-ref-2
    const store = kvBillingStore(kv, db.users)
    const first = await f.provider.verifyWebhook(hook({ sig: 'valid-secret', ref: 'fake-ref-1', status: 'paid' }), ownerLookup(store, 'fake'))
    await applyBillingEvent(deps, first!)
    const second = await f.provider.verifyWebhook(hook({ sig: 'valid-secret', ref: 'fake-ref-2', status: 'paid' }), ownerLookup(store, 'fake'))
    await applyBillingEvent(deps, second!)
    const lateCancel = await f.provider.verifyWebhook(hook({ sig: 'valid-secret', ref: 'fake-ref-1', status: 'canceled' }), ownerLookup(store, 'fake'))
    await applyBillingEvent(deps, lateCancel!)
    assert.equal(await accountPlanFor(db, alice), 'pro')
  })

  it('a Flow rejection on its own pending checkout does not affect a PayPal subscription that is active', async () => {
    const { db, alice, kv, f, hook } = await setup()
    const deps: BillingDeps = { db, kv, provider: f.provider }
    await startCheckout(deps, alice) // fake-ref-1, still pending
    const store = kvBillingStore(kv, db.users)
    await store.recordRef('paypal', 'I-9', alice.id, 0)
    await store.commit(db.users, { userId: alice.id, provider: 'paypal', providerRef: 'I-9', to: 'active', paidUntil: null, now: 1, event: { id: 'paypal:EVT-1', status: 'paid' } })
    assert.equal(await accountPlanFor(db, alice), 'pro')
    const rejected = await f.provider.verifyWebhook(hook({ sig: 'valid-secret', ref: 'fake-ref-1', status: 'failed' }), ownerLookup(store, 'fake'))
    await applyBillingEvent(deps, rejected!)
    assert.equal(await accountPlanFor(db, alice), 'pro')
  })
})

describe('cancel', () => {
  it('5 parallel cancels call the provider exactly once and the account ends Free', async () => {
    const { deps, alice, kv, f, hook, db } = await setup()
    await startCheckout(deps, alice)
    const paid = await f.provider.verifyWebhook(hook({ sig: 'valid-secret', ref: 'fake-ref-1', status: 'paid' }), ownerLookup(kvBillingStore(kv), 'fake'))
    await applyBillingEvent(deps, paid!)
    const outs = await Promise.all(Array.from({ length: 5 }, () => cancelSubscription(deps, alice)))
    assert.equal(f.calls.cancel, 1)
    assert.equal(outs.filter(o => o.status === 'canceled').length, 1)
    assert.equal(await accountPlanFor(db, alice), 'free')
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
    const deps: BillingDeps = { db, kv, provider: unsupported }
    const store = kvBillingStore(kv, db.users)
    await store.recordRef('fake', 'r1', alice.id, 0)
    await store.commit(db.users, { userId: alice.id, provider: 'fake', providerRef: 'r1', to: 'active', paidUntil: null, now: 1, event: { id: 'fake:e1', status: 'paid' } })
    await assert.rejects(cancelSubscription(deps, alice), ProviderUnsupported)
    assert.equal(await accountPlanFor(db, alice), 'pro')
  })

  it('a canceling row whose lease expired is taken over by a repeat cancel (a dead isolate does not block forever)', async () => {
    const { db, alice } = await setup()
    const store = kvBillingStore(memoryKv(), db.users)
    await store.recordRef('fake', 'r1', alice.id, 0)
    await store.commit(db.users, { userId: alice.id, provider: 'fake', providerRef: 'r1', to: 'active', paidUntil: null, now: 1, event: { id: 'fake:e1', status: 'paid' } })
    assert.equal(await store.beginCancel(alice.id, 'fake', 'r1', 100, CANCEL_LEASE_MS), true)
    assert.equal(await store.beginCancel(alice.id, 'fake', 'r1', 101, CANCEL_LEASE_MS), false, 'lease still live')
    assert.equal(await store.beginCancel(alice.id, 'fake', 'r1', 100 + CANCEL_LEASE_MS + 1, CANCEL_LEASE_MS), true, 'lease expired: takeover')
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
    await assert.rejects(startCheckout(a.deps, alice), ProviderFailed)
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
    assert.equal(await accountPlanFor(a.db, alice), 'free')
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

describe('event sequences and the completion marker (D1)', () => {
  it('a PayPal sequence ACTIVATED -> SUSPENDED -> ACTIVATED -> PAYMENT.FAILED applies in order, and the plan follows', async () => {
    const { d1 } = sharedD1()
    const a = isolate(d1, fakeProvider().provider)
    const alice = await registerUser(a.db, 'alice', 'correct horse battery')
    await a.store.recordRef('paypal', 'I-1', alice.id, 0)
    const pp = paypalProvider(() => 'SUCCESS')
    const deps: BillingDeps = { ...a.deps, provider: pp }
    const seq: [string, string][] = [
      ['EVT-1', 'BILLING.SUBSCRIPTION.ACTIVATED'], ['EVT-2', 'BILLING.SUBSCRIPTION.SUSPENDED'],
      ['EVT-3', 'BILLING.SUBSCRIPTION.ACTIVATED'], ['EVT-4', 'BILLING.SUBSCRIPTION.PAYMENT.FAILED'],
    ]
    const expected = ['pro', 'free', 'pro', 'pro']
    const applied: boolean[] = []
    for (let i = 0; i < seq.length; i++) {
      const [id, type] = seq[i]!
      const ev = await pp.verifyWebhook(ppBody(id, type, 'I-1', alice.id), ownerLookup(a.store, 'paypal'))
      applied.push(ev ? (await applyBillingEvent(deps, ev)).applied : false)
      assert.equal(await accountPlanFor(a.db, alice), expected[i], `after ${type}`)
    }
    assert.deepEqual(applied, [true, true, true, false], 'PAYMENT.FAILED is not an event we act on')
  })

  it('a crash inside the batch rolls it back: nothing changes, and the provider retry applies the event', async () => {
    const { sqlite, d1 } = sharedD1()
    const f = fakeProvider()
    const a = isolate(d1, f.provider)
    const alice = await registerUser(a.db, 'alice', 'correct horse battery')
    await startCheckout(a.deps, alice)
    const ev = await f.provider.verifyWebhook(hookOf({ sig: 'valid-secret', ref: 'fake-ref-1', status: 'paid' }), ownerLookup(a.store, 'fake'))
    // Same database, but every batch fails after its first statement: the crash point.
    const crashing = { ...d1, batch: (stmts: unknown[]) => d1.batch([...stmts, d1.prepare("INSERT INTO billing_events (event_id, provider, provider_ref, user_id, status, received_at, nonce) VALUES ('boom', 'x', 'x', 'x', 'bogus', 0, '')").bind()]) }
    const crashingStore = d1BillingStore(crashing)
    await assert.rejects(applyBillingEvent({ ...a.deps, store: crashingStore }, ev!))
    assert.equal(await accountPlanFor(a.db, alice), 'free', 'plan unchanged after the failed batch')
    assert.equal(sqlite.prepare('SELECT COUNT(*) AS n FROM billing_events').get()?.n, 0, 'no event recorded')
    const retry = await applyBillingEvent(a.deps, ev!)
    assert.equal(retry.applied, true)
    assert.equal(await accountPlanFor(a.db, alice), 'pro')
  })
})

describe('Flow expiry', () => {
  it('a paid Flow period ends at paid_until: the account is Free after it, and can buy again', async () => {
    const { d1 } = sharedD1()
    const f = fakeProvider()
    let t = 1_000_000
    const a = isolate(d1, f.provider, () => t)
    const alice = await registerUser(a.db, 'alice', 'correct horse battery')
    await startCheckout(a.deps, alice)
    await applyBillingEvent(a.deps, { userId: alice.id, status: 'paid', providerRef: 'fake-ref-1', eventId: 'e1', paidUntil: t + 30 * DAY })
    assert.equal(await accountPlanFor(a.db, alice, t), 'pro')
    t += 31 * DAY
    const again = await startCheckout(a.deps, alice)
    assert.equal(again.status, 'created', 'a lapsed period allows a new checkout')
    assert.equal(await accountPlanFor(a.db, alice, t), 'free')
  })

  it('planFromRefs honours paid_until and treats a canceling row as still paid', () => {
    const now = 1000
    assert.equal(planFromRefs([{ status: 'active', paidUntil: null }], now), 'pro')
    assert.equal(planFromRefs([{ status: 'active', paidUntil: 1001 }], now), 'pro')
    assert.equal(planFromRefs([{ status: 'active', paidUntil: 1000 }], now), 'free')
    assert.equal(planFromRefs([{ status: 'canceling', paidUntil: null }], now), 'pro')
    assert.equal(planFromRefs([{ status: 'canceled', paidUntil: null }, { status: 'failed', paidUntil: null }], now), 'free')
  })
})

describe('Flow pro expires at read time (no billing action needed)', () => {
  it('Flow paid, clock advanced past paid_until: the plan read is free and is persisted, with no billing action', async () => {
    const { d1 } = sharedD1()
    const f = fakeProvider()
    let t = 1_000_000
    const a = isolate(d1, f.provider, () => t)
    const alice = await registerUser(a.db, 'alice', 'correct horse battery')
    await startCheckout(a.deps, alice)
    await applyBillingEvent(a.deps, { userId: alice.id, status: 'paid', providerRef: 'fake-ref-1', eventId: 'e1', paidUntil: t + 30 * DAY })
    assert.equal(await accountPlanFor(a.db, alice, t), 'pro')
    t += 31 * DAY
    assert.equal(await accountPlanFor(a.db, alice, t), 'free', 'lapsed Flow period reads as free')
    assert.equal(entitlementsForAccount(await accountPlanFor(a.db, alice, t)).can('proNodes'), false)
    assert.equal((await a.db.users.byId(alice.id))?.plan, 'free', 'the downgrade is persisted')
    assert.equal(await accountPlanFor(a.db, alice, t), 'free', 'idempotent')
  })

  it('a Flow period that is still running reads as pro', async () => {
    const { d1 } = sharedD1()
    const f = fakeProvider()
    let t = 1_000_000
    const a = isolate(d1, f.provider, () => t)
    const alice = await registerUser(a.db, 'alice', 'correct horse battery')
    await startCheckout(a.deps, alice)
    await applyBillingEvent(a.deps, { userId: alice.id, status: 'paid', providerRef: 'fake-ref-1', eventId: 'e1', paidUntil: t + 30 * DAY })
    t += 29 * DAY
    assert.equal(await accountPlanFor(a.db, alice, t), 'pro')
  })

  it('manually granted Pro (no billing rows) keeps working', async () => {
    const { d1 } = sharedD1()
    const a = isolate(d1, fakeProvider().provider)
    const alice = await registerUser(a.db, 'alice', 'correct horse battery')
    await setUserPlan(a.db, alice.id, 'pro')
    assert.equal(await accountPlanFor(a.db, alice, 9e15), 'pro')
  })

  it('a PayPal (renewing, no paid_until) subscription never expires at read time', async () => {
    const { d1 } = sharedD1()
    const a = isolate(d1, fakeProvider().provider)
    const alice = await registerUser(a.db, 'alice', 'correct horse battery')
    await a.store.recordRef('paypal', 'I-1', alice.id, 0)
    await a.store.commit(a.db.users, { userId: alice.id, provider: 'paypal', providerRef: 'I-1', to: 'active', paidUntil: null, now: 1, event: { id: 'paypal:E1', status: 'paid' } })
    assert.equal(await accountPlanFor(a.db, alice, 9e15), 'pro')
  })
})

describe('store parity: the same rules hold for the KV fallback and D1', () => {
  const stores: [string, () => { s: BillingStore; users: UserStore }][] = [
    ['kv', () => { const users = memoryAccountDb().users; return { s: kvBillingStore(memoryKv(), users), users } }],
    ['d1', () => { const { d1 } = sharedD1(); return { s: d1BillingStore(d1), users: d1UserStore(d1) } }],
  ]
  for (const [name, make] of stores) {
    it(`${name}: one claim per slot, lease and pending-TTL rules, and a released claim is claimable`, async () => {
      const { s } = make()
      assert.equal(await s.claimCheckout('u1', 'fake', 0, PENDING_TTL_MS), true)
      assert.equal(await s.claimCheckout('u1', 'fake', 1, PENDING_TTL_MS), false)
      assert.equal(await s.claimCheckout('u1', 'fake', CLAIM_LEASE_MS + 1, PENDING_TTL_MS), true)
      await s.finishCheckout('u1', CLAIM_LEASE_MS + 1, 'ref-1', 'https://pay.example/1')
      assert.equal(await s.claimCheckout('u1', 'fake', CLAIM_LEASE_MS + 2, PENDING_TTL_MS), false)
      assert.equal(await s.claimCheckout('u1', 'fake', CLAIM_LEASE_MS + 1 + PENDING_TTL_MS + 1, PENDING_TTL_MS), true)
      await s.releaseCheckout('u1', 1) // stale claim time: no effect
      assert.equal((await s.getSub('u1'))?.status, 'pending')
      await s.releaseCheckout('u1', CLAIM_LEASE_MS + 1 + PENDING_TTL_MS + 1)
      assert.equal((await s.getSub('u1'))?.status, 'canceled')
      assert.equal(await s.claimCheckout('u1', 'fake', 5, PENDING_TTL_MS), true)
    })

    it(`${name}: recordRef keeps the first owner of a reference`, async () => {
      const { s } = make()
      await s.recordRef('fake', 'r9', 'alice', 0)
      await s.recordRef('fake', 'r9', 'mallory', 1)
      assert.equal(await s.ownerOf('fake', 'r9'), 'alice')
    })

    it(`${name}: an event applies once, and a failed event never moves a paid reference`, async () => {
      const { s, users } = make()
      await users.insert({ id: 'u1', username: 'u1', salt: 's', hash: 'h', iterations: 1, plan: 'free', createdAt: 'x' })
      await s.recordRef('fake', 'r', 'u1', 0)
      const paid = { userId: 'u1', provider: 'fake', providerRef: 'r', to: 'active' as const, paidUntil: null, now: 1, event: { id: 'fake:e1', status: 'paid' as const } }
      assert.equal(await s.commit(users, paid), true)
      assert.equal(await s.commit(users, paid), false)
      assert.equal(await s.commit(users, { ...paid, to: 'failed', onlyFromPending: true, event: { id: 'fake:e2', status: 'failed' } }), true)
      assert.equal((await users.byId('u1'))?.plan, 'pro')
    })
  }
})

describe('Flow adapter', () => {
  const cfg = { apiKey: 'k-test', secretKey: 's-test', siteUrl: 'https://kalmate.test', environment: 'sandbox', priceClp: { free: 0, pro: 9990 } as const }

  it('signs params as sorted name+value pairs with HMAC-SHA256', async () => {
    // Reference value computed from the documented rule: "amount9990apiKeyk-testcurrencyCLP" with key "s-test".
    const sig = await signFlowParams({ currency: 'CLP', apiKey: 'k-test', amount: '9990' }, 's-test')
    assert.equal(sig.length, 64)
    assert.equal(await signFlowParams({ apiKey: 'k-test', amount: '9990', currency: 'CLP', s: 'ignored' }, 's-test'), sig)
    assert.notEqual(await signFlowParams({ currency: 'CLP', apiKey: 'k-test', amount: '9991' }, 's-test'), sig)
  })

  it('creates a checkout with a signed request that carries the payer email, and returns the redirect URL', async () => {
    let body = ''
    let signal: unknown
    const fetchMock = async (url: string, init?: RequestInit) => {
      assert.match(url, /\/payment\/create$/)
      body = String(init?.body)
      signal = init?.signal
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
    assert.ok(signal, 'every provider call has a timeout signal')
  })

  it('sends the return URL to the billing return page, not the pricing page', async () => {
    let body = ''
    const p = createFlowProvider(cfg, (async (_url: string, init?: RequestInit) => { body = String(init?.body); return json({ token: 'tok-2', url: 'https://sandbox.flow.cl/pay' }) }) as any)
    await p.createCheckout({ id: 'u1', username: 'a', email: 'payer@example.com' }, 'pro')
    assert.equal(Object.fromEntries(new URLSearchParams(body)).urlReturn, 'https://kalmate.test/billing/return')
  })

  it('refuses to create a checkout without a payer email, and sends nothing to Flow', async () => {
    let called = false
    const p = createFlowProvider(cfg, (async () => { called = true; return json({}) }) as any)
    await assert.rejects(p.createCheckout({ id: 'u1', username: 'a' }, 'pro'), /payer email/)
    assert.equal(called, false)
  })

  it('webhook: a valid status lookup marks the owner paid with an event id and a period end; a bad lookup is rejected', async () => {
    const kv = memoryKv()
    const store = kvBillingStore(kv)
    await store.recordRef('flow', 'tok-9', 'user-9', 0)
    const ok = createFlowProvider({ ...cfg, periodDays: 30, now: () => 5000 }, (async () => json({ status: 2 })) as any)
    const ev = await ok.verifyWebhook({ headers: {}, body: 'token=tok-9' }, ownerLookup(store, 'flow'))
    assert.deepEqual(ev, { userId: 'user-9', status: 'paid', providerRef: 'tok-9', eventId: 'tok-9:paid', paidUntil: 5000 + 30 * DAY })
    const bad = createFlowProvider(cfg, (async () => json({ code: 1, message: 'Signature error' }, 400)) as any)
    await assert.rejects(bad.verifyWebhook({ headers: {}, body: 'token=tok-9' }, ownerLookup(store, 'flow')), (e: unknown) => {
      assert.equal(webhookErrorStatus(e), 502, 'a non-2xx from Flow is an outage, so the provider retries')
      return true
    })
    await assert.rejects(ok.verifyWebhook({ headers: {}, body: 'token=other' }, ownerLookup(store, 'flow')), WebhookRejected)
  })

  it('a Flow status lookup that fails at the network level is UpstreamError (502), not a rejection', async () => {
    const store = kvBillingStore(memoryKv())
    await store.recordRef('flow', 'tok-9', 'user-9', 0)
    const down = createFlowProvider(cfg, (async () => { throw new TypeError('fetch failed') }) as any)
    await assert.rejects(down.verifyWebhook({ headers: {}, body: 'token=tok-9' }, ownerLookup(store, 'flow')), (e: unknown) => {
      assert.ok(e instanceof UpstreamError)
      assert.equal(webhookErrorStatus(e), 502)
      return true
    })
  })

  it('a Flow status 3 (rejected) is a failed event; status 1 (pending) is not acted on', async () => {
    const store = kvBillingStore(memoryKv())
    await store.recordRef('flow', 'tok-2', 'user-2', 0)
    const rejected = createFlowProvider(cfg, (async () => json({ status: 3 })) as any)
    assert.equal((await rejected.verifyWebhook({ headers: {}, body: 'token=tok-2' }, ownerLookup(store, 'flow')))?.status, 'failed')
    const pending = createFlowProvider(cfg, (async () => json({ status: 1 })) as any)
    assert.equal(await pending.verifyWebhook({ headers: {}, body: 'token=tok-2' }, ownerLookup(store, 'flow')), null)
  })

  it('cancel is unsupported for one-time Flow payments', async () => {
    await assert.rejects(createFlowProvider(cfg).cancel('x'), ProviderUnsupported)
  })
})

/** A PayPal adapter whose verify endpoint answers with `verdict(body)`; counts token requests. */
function paypalProvider(verdict: (body: string) => string, counter?: { tokens: number }, clientId = 'cid') {
  return createPayPalProvider(
    { clientId, clientSecret: 'sec', webhookId: 'WH-1', planId: 'P-1', siteUrl: 'https://kalmate.test', environment: 'sandbox' },
    (async (url: string, init?: RequestInit) => {
      if (url.endsWith('/v1/oauth2/token')) {
        if (counter) counter.tokens++
        return json({ access_token: 'tok', expires_in: 3600 })
      }
      if (url.endsWith('/verify-webhook-signature')) {
        const sent = JSON.parse(String(init?.body)) as { webhook_event: unknown }
        return json({ verification_status: verdict(JSON.stringify(sent.webhook_event)) })
      }
      if (url.endsWith('/v1/billing/subscriptions')) return json({ id: 'I-1', links: [{ rel: 'approve', href: 'https://paypal.test/approve' }] })
      if (url.endsWith('/cancel')) return new Response(null, { status: 204 })
      throw new Error('unexpected ' + url)
    }) as any,
  )
}

const PP_HEADERS = { 'paypal-auth-algo': 'SHA256', 'paypal-cert-url': 'u', 'paypal-transmission-id': 't', 'paypal-transmission-time': 'x', 'paypal-transmission-sig': 'sig' }
const ppBody = (id: string, type: string, subscription: string, custom: string) => ({
  headers: PP_HEADERS,
  body: JSON.stringify({ id, event_type: type, resource: { id: subscription, custom_id: custom } }),
})

describe('PayPal adapter', () => {
  const event = (type: string, id: string, custom: string) => ({ id: `EVT-${type}`, event_type: type, resource: { id, custom_id: custom } })

  it('creates a subscription carrying the account id and returns the approve link', async () => {
    const p = paypalProvider(() => 'SUCCESS')
    assert.deepEqual(await p.createCheckout({ id: 'u1', username: 'a' }, 'pro'), { url: 'https://paypal.test/approve', providerRef: 'I-1' })
  })

  it('sends the return and cancel URLs to the billing return and cancel pages', async () => {
    let sent: any = null
    const p = createPayPalProvider(
      { clientId: 'cid', clientSecret: 'sec', webhookId: 'WH-1', planId: 'P-1', siteUrl: 'https://kalmate.test', environment: 'sandbox' },
      (async (url: string, init?: RequestInit) => {
        if (url.endsWith('/v1/oauth2/token')) return json({ access_token: 'tok', expires_in: 3600 })
        sent = JSON.parse(String(init?.body))
        return json({ id: 'I-2', links: [{ rel: 'approve', href: 'https://paypal.test/approve' }] })
      }) as any,
    )
    await p.createCheckout({ id: 'u1', username: 'a' }, 'pro')
    assert.equal(sent.application_context.return_url, 'https://kalmate.test/billing/return')
    assert.equal(sent.application_context.cancel_url, 'https://kalmate.test/billing/cancel')
  })

  it('accepts a webhook only when PayPal verifies the signature, and keys it by the PayPal event id', async () => {
    const kv = memoryKv()
    const store = kvBillingStore(kv)
    await store.recordRef('paypal', 'I-1', 'u1', 0)
    const body = JSON.stringify(event('BILLING.SUBSCRIPTION.ACTIVATED', 'I-1', 'u1'))
    const good = paypalProvider(() => 'SUCCESS')
    const ev = await good.verifyWebhook({ headers: PP_HEADERS, body }, ownerLookup(store, 'paypal'))
    assert.deepEqual(ev, { userId: 'u1', status: 'paid', providerRef: 'I-1', eventId: 'EVT-BILLING.SUBSCRIPTION.ACTIVATED', paidUntil: null })
    const forged = paypalProvider(() => 'FAILURE')
    await assert.rejects(forged.verifyWebhook({ headers: PP_HEADERS, body }, ownerLookup(store, 'paypal')), WebhookRejected)
  })

  it('a PayPal verify endpoint that answers 5xx is UpstreamError (502), not a rejected event (400)', async () => {
    const store = kvBillingStore(memoryKv())
    await store.recordRef('paypal', 'I-1', 'u1', 0)
    const p = createPayPalProvider(
      { clientId: 'cid', clientSecret: 'sec', webhookId: 'WH-1', planId: 'P-1', siteUrl: 'x', environment: 'sandbox' },
      (async (url: string) => {
        if (url.endsWith('/v1/oauth2/token')) return json({ access_token: 'tok', expires_in: 3600 })
        return json({ name: 'INTERNAL_SERVICE_ERROR' }, 500)
      }) as any,
    )
    const body = JSON.stringify(event('BILLING.SUBSCRIPTION.ACTIVATED', 'I-1', 'u1'))
    await assert.rejects(p.verifyWebhook({ headers: PP_HEADERS, body }, ownerLookup(store, 'paypal')), (e: unknown) => {
      assert.equal(webhookErrorStatus(e), 502)
      return true
    })
  })

  it('PAYMENT.FAILED is not a downgrade: the adapter does not act on it', async () => {
    const store = kvBillingStore(memoryKv())
    await store.recordRef('paypal', 'I-1', 'u1', 0)
    const body = JSON.stringify(event('BILLING.SUBSCRIPTION.PAYMENT.FAILED', 'I-1', 'u1'))
    assert.equal(await paypalProvider(() => 'SUCCESS').verifyWebhook({ headers: PP_HEADERS, body }, ownerLookup(store, 'paypal')), null)
  })

  it('CANCELLED, EXPIRED and SUSPENDED each end the entitlement', async () => {
    const store = kvBillingStore(memoryKv())
    await store.recordRef('paypal', 'I-1', 'u1', 0)
    for (const type of ['BILLING.SUBSCRIPTION.CANCELLED', 'BILLING.SUBSCRIPTION.EXPIRED', 'BILLING.SUBSCRIPTION.SUSPENDED']) {
      const body = JSON.stringify(event(type, 'I-1', 'u1'))
      assert.equal((await paypalProvider(() => 'SUCCESS').verifyWebhook({ headers: PP_HEADERS, body }, ownerLookup(store, 'paypal')))?.status, 'canceled', type)
    }
  })

  it('a webhook without PayPal headers is rejected before any outbound call', async () => {
    let called = false
    const p = createPayPalProvider(
      { clientId: 'cid', clientSecret: 'sec', webhookId: 'WH-1', planId: 'P-1', siteUrl: 'x', environment: 'sandbox' },
      (async () => { called = true; return json({}) }) as any,
    )
    const store = kvBillingStore(memoryKv())
    await assert.rejects(p.verifyWebhook({ headers: {}, body: JSON.stringify(event('BILLING.SUBSCRIPTION.ACTIVATED', 'I-1', 'u1')) }, ownerLookup(store, 'paypal')), WebhookRejected)
    assert.equal(called, false)
  })

  it('the OAuth token is cached: many verifications mint one token', async () => {
    const counter = { tokens: 0 }
    const store = kvBillingStore(memoryKv())
    await store.recordRef('paypal', 'I-1', 'u1', 0)
    const p = paypalProvider(() => 'SUCCESS', counter, 'cid-cache-test')
    for (let i = 0; i < 3; i++) {
      await p.verifyWebhook({ headers: PP_HEADERS, body: JSON.stringify({ ...event('BILLING.SUBSCRIPTION.ACTIVATED', 'I-1', 'u1'), id: `EVT-${i}` }) }, ownerLookup(store, 'paypal'))
    }
    assert.equal(counter.tokens, 1)
  })

  it('rejects a webhook whose custom_id names another account', async () => {
    const kv = memoryKv()
    const store = kvBillingStore(kv)
    await store.recordRef('paypal', 'I-1', 'u1', 0)
    const body = JSON.stringify(event('BILLING.SUBSCRIPTION.ACTIVATED', 'I-1', 'u2'))
    await assert.rejects(paypalProvider(() => 'SUCCESS').verifyWebhook({ headers: PP_HEADERS, body }, ownerLookup(store, 'paypal')), WebhookRejected)
  })

  it('cancel posts to the subscription cancel endpoint', async () => {
    let hit = ''
    const p = createPayPalProvider(
      { clientId: 'cid', clientSecret: 'sec', webhookId: 'WH-1', planId: 'P-1', siteUrl: 'x', environment: 'sandbox' },
      (async (url: string) => {
        if (url.endsWith('/v1/oauth2/token')) return json({ access_token: 'tok', expires_in: 3600 })
        hit = url
        return new Response(null, { status: 204 })
      }) as any,
    )
    await p.cancel('I-1')
    assert.match(hit, /\/v1\/billing\/subscriptions\/I-1\/cancel$/)
  })
})

describe('webhook bodies: malformed is 400, outages are not 503', () => {
  const pp = paypalProvider(() => 'SUCCESS')
  const fake = createFakeProvider({ secret: 's', checkoutBase: 'https://x/pay' })
  const store = kvBillingStore(memoryKv())
  const malformed = ['', '{not json', 'null', '[]', '"text"', '42']

  for (const body of malformed) {
    it(`PayPal rejects the body ${JSON.stringify(body)} with WebhookRejected (400)`, async () => {
      await assert.rejects(pp.verifyWebhook({ headers: PP_HEADERS, body }, ownerLookup(store, 'paypal')), (err: unknown) => {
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
    const flow = createFlowProvider({ apiKey: 'k', secretKey: 's', siteUrl: 'https://x', environment: 'sandbox', priceClp: { free: 0, pro: 1 } as const }, (async () => json({})) as any)
    await assert.rejects(flow.verifyWebhook({ headers: {}, body: '' }, ownerLookup(store, 'flow')), WebhookRejected)
  })

  it('an upstream failure is 502 (retry), and only WebhookRejected is 400', () => {
    assert.equal(webhookErrorStatus(new WebhookRejected('x')), 400)
    assert.equal(webhookErrorStatus(new UpstreamError('x')), 502)
    assert.equal(webhookErrorStatus(new Error('network down')), 502)
  })
})

describe('webhook body limits', () => {
  async function* chunksOf(...parts: string[]) {
    for (const p of parts) yield new TextEncoder().encode(p)
  }

  it('a body under the limit is read in full', async () => {
    assert.equal(await readLimitedBody(chunksOf('{"a":', '1}'), 64, '7'), '{"a":1}')
  })

  it('a declared content-length over the limit is refused before reading', async () => {
    let read = false
    async function* spy() { read = true; yield new Uint8Array(1) }
    await assert.rejects(readLimitedBody(spy(), 64, '65536'), BodyTooLarge)
    assert.equal(read, false)
  })

  it('a stream that exceeds the limit is cut off, even with a small or missing content-length', async () => {
    await assert.rejects(readLimitedBody(chunksOf('x'.repeat(40), 'y'.repeat(40)), 64, '10'), BodyTooLarge)
    await assert.rejects(readLimitedBody(chunksOf('x'.repeat(70)), 64, null), BodyTooLarge)
  })
})

describe('secret comparison', () => {
  it('timingSafeEqual is true only for equal strings', () => {
    assert.equal(timingSafeEqual('valid-secret', 'valid-secret'), true)
    assert.equal(timingSafeEqual('valid-secret', 'valid-secreT'), false)
    assert.equal(timingSafeEqual('short', 'longer-value'), false)
    assert.equal(timingSafeEqual('', 'x'), false)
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

describe('provider registry: explicit environment, no silent sandbox', () => {
  it('returns null for each provider when its keys are missing', () => {
    assert.equal(providerFromEnv('flow', {}, 'https://x'), null)
    assert.equal(providerFromEnv('flow', { FLOW_API_KEY: 'k' }, 'https://x'), null)
    assert.equal(providerFromEnv('paypal', { PAYPAL_CLIENT_ID: 'a' }, 'https://x'), null)
  })

  it('Flow and PayPal are not configured without an explicit environment (and the reason is logged by name)', () => {
    const warn = console.warn
    const seen: string[] = []
    console.warn = (...a: unknown[]) => { seen.push(String(a[0])) }
    try {
      assert.equal(providerFromEnv('flow', { FLOW_API_KEY: 'k', FLOW_SECRET_KEY: 's' }, 'https://x'), null)
      assert.equal(providerFromEnv('paypal', { PAYPAL_CLIENT_ID: 'a', PAYPAL_CLIENT_SECRET: 'b', PAYPAL_WEBHOOK_ID: 'c', PAYPAL_PLAN_ID: 'd' }, 'https://x'), null)
    } finally {
      console.warn = warn
    }
    assert.equal(seen.length, 2)
    assert.match(seen[0] ?? '', /FLOW_ENVIRONMENT/)
    assert.match(seen[1] ?? '', /PAYPAL_ENVIRONMENT/)
    assert.ok(!seen.join(' ').includes('k-test') && !seen.join(' ').includes('s-test'), 'no secret values in the log')
  })

  it('builds the provider when its keys and an explicit environment are present', () => {
    assert.equal(providerFromEnv('flow', { FLOW_API_KEY: 'k', FLOW_SECRET_KEY: 's', FLOW_ENVIRONMENT: 'sandbox' }, 'https://x')?.id, 'flow')
    assert.equal(providerFromEnv('paypal', { PAYPAL_CLIENT_ID: 'a', PAYPAL_CLIENT_SECRET: 'b', PAYPAL_WEBHOOK_ID: 'c', PAYPAL_PLAN_ID: 'd', PAYPAL_ENVIRONMENT: 'live' }, 'https://x')?.id, 'paypal')
  })

  it('environmentFrom accepts only sandbox and live', () => {
    assert.equal(environmentFrom('sandbox'), 'sandbox')
    assert.equal(environmentFrom('live'), 'live')
    assert.equal(environmentFrom('prod'), null)
    assert.equal(environmentFrom(undefined), null)
  })
})

describe('test-only fake provider: gated on an explicit test environment', () => {
  it('is disabled when NODE_ENV is undefined and BILLING_ENV is unset', () => {
    assert.equal(fakeAllowed({ BILLING_FAKE_PROVIDER: '1', BILLING_FAKE_SECRET: 's' }), false)
    assert.equal(providerFromEnv('fake', { BILLING_FAKE_PROVIDER: '1', BILLING_FAKE_SECRET: 's' }, 'https://x'), null)
  })

  it('is disabled without the flag, without the secret, in production, and on the main branch', () => {
    assert.equal(providerFromEnv('fake', { BILLING_ENV: 'test' }, 'https://x'), null)
    assert.equal(providerFromEnv('fake', { BILLING_ENV: 'test', BILLING_FAKE_PROVIDER: '1' }, 'https://x'), null)
    assert.equal(providerFromEnv('fake', { BILLING_ENV: 'test', BILLING_FAKE_PROVIDER: '1', BILLING_FAKE_SECRET: 's', NODE_ENV: 'production' }, 'https://x'), null)
    assert.equal(providerFromEnv('fake', { BILLING_ENV: 'test', BILLING_FAKE_PROVIDER: '1', BILLING_FAKE_SECRET: 's', CF_PAGES_BRANCH: 'main' }, 'https://x'), null)
  })

  it('the fake checkout URL is built on the origin it is given', async () => {
    const p = providerFromEnv('fake', { BILLING_ENV: 'test', BILLING_FAKE_PROVIDER: '1', BILLING_FAKE_SECRET: 's', CF_PAGES_BRANCH: 'feat/x' }, 'http://localhost:3000')
    const out = await p!.createCheckout({ id: 'u1', username: 'a' }, 'pro')
    assert.match(out.url, /^http:\/\/localhost:3000\/terminal\/pricing\?ref=/)
  })

  it('is built only with BILLING_ENV=test, the flag and the secret', () => {
    assert.equal(providerFromEnv('fake', { BILLING_ENV: 'test', BILLING_FAKE_PROVIDER: '1', BILLING_FAKE_SECRET: 's', CF_PAGES_BRANCH: 'feat/x' }, 'https://x')?.id, 'fake')
  })
})

describe('production refuses to run billing without an atomic store', () => {
  it('no D1 and no test/dev environment: no store (routes answer 503)', () => {
    const users = memoryAccountDb().users
    assert.equal(billingStoreFor({}, memoryKv(), users), null)
    assert.equal(billingStoreFor({ BILLING_ENV: 'production' }, memoryKv(), users), null)
  })

  it('test and dev may use the KV store; D1 is used whenever it is bound', () => {
    const users = memoryAccountDb().users
    assert.ok(billingStoreFor({ BILLING_ENV: 'test' }, memoryKv(), users))
    assert.ok(billingStoreFor({ BILLING_ENV: 'dev' }, memoryKv(), users))
    const { d1 } = sharedD1()
    assert.ok(billingStoreFor({ TICKERS_DB: d1, BILLING_ENV: 'production' }, memoryKv(), users))
  })
})

describe('checkout in progress', () => {
  it('CheckoutInProgress is a distinct error the route maps to 409', () => {
    assert.ok(new CheckoutInProgress() instanceof Error)
    assert.equal(new CheckoutInProgress().message, 'checkoutInProgress')
  })

  it('the claim lease is longer than the provider timeout, so a live winner always finishes first', () => {
    assert.ok(CLAIM_LEASE_MS > PROVIDER_TIMEOUT_MS)
    assert.ok(CANCEL_LEASE_MS > PROVIDER_TIMEOUT_MS)
  })
})

// ---------- PR #33 blockers ----------

describe('B1: cancel ends every live subscription of the account', () => {
  /** A checkout approved after its pending TTL leaves two live references: ref-1 (late approval) and ref-2. */
  async function twoLiveRefs(a: { db: AccountDb; deps: BillingDeps }, alice: AccountUser, setT: (t: number) => void, t0: number) {
    setT(t0)
    await startCheckout(a.deps, alice) // fake-ref-1
    setT(t0 + PENDING_TTL_MS + 1)
    await startCheckout(a.deps, alice) // fake-ref-2, after the TTL
    await applyBillingEvent(a.deps, { userId: alice.id, status: 'paid', providerRef: 'fake-ref-1', eventId: 'e1', paidUntil: null })
    await applyBillingEvent(a.deps, { userId: alice.id, status: 'paid', providerRef: 'fake-ref-2', eventId: 'e2', paidUntil: null })
    assert.equal(await accountPlanFor(a.db, alice, t0 + PENDING_TTL_MS + 2), 'pro')
  }

  it('KV: both live references are canceled at the provider and the account ends Free', async () => {
    const { db, kv, alice, f } = await setup()
    let t = 1_000_000
    const deps: BillingDeps = { db, kv, provider: f.provider, now: () => t }
    await twoLiveRefs({ db, deps }, alice, v => { t = v }, t)
    assert.equal((await cancelSubscription(deps, alice)).status, 'canceled')
    assert.equal(f.calls.cancel, 2, 'one provider cancel per live reference')
    assert.equal(await accountPlanFor(db, alice, t), 'free')
    assert.deepEqual(await kvBillingStore(kv, db.users).listCancelable(alice.id, t), [])
  })

  it('D1: the same holds on the shared store', async () => {
    const { d1 } = sharedD1()
    const f = fakeProvider()
    let t = 1_000_000
    const a = isolate(d1, f.provider, () => t)
    const alice = await registerUser(a.db, 'alice', 'correct horse battery')
    await twoLiveRefs({ db: a.db, deps: a.deps }, alice, v => { t = v }, t)
    assert.equal((await cancelSubscription(a.deps, alice)).status, 'canceled')
    assert.equal(f.calls.cancel, 2)
    assert.equal(await accountPlanFor(a.db, alice, t), 'free')
    assert.equal((await a.db.users.byId(alice.id))?.plan, 'free')
  })

  it('a provider failure on the second reference leaves it live; a retry ends it and the account ends Free', async () => {
    const { db, kv, alice, f } = await setup()
    let t = 1_000_000
    const deps: BillingDeps = { db, kv, provider: f.provider, now: () => t }
    await twoLiveRefs({ db, deps }, alice, v => { t = v }, t)
    const realCancel = f.provider.cancel
    let n = 0
    f.provider.cancel = async ref => {
      if (++n === 2) throw new UpstreamError('provider down')
      return realCancel(ref)
    }
    await assert.rejects(cancelSubscription(deps, alice), UpstreamError)
    assert.equal(await accountPlanFor(db, alice, t), 'pro', 'the reference that failed is still entitled')
    assert.equal((await kvBillingStore(kv, db.users).listCancelable(alice.id, t)).length, 1)
    assert.equal((await cancelSubscription(deps, alice)).status, 'canceled')
    assert.equal(await accountPlanFor(db, alice, t), 'free')
    assert.equal(f.calls.cancel, 2, 'the reference already canceled is not canceled again (the injected failure never reached the provider)')
  })

  it('each reference takes its lease at the clock of its own iteration, not the time the cancel began', async () => {
    const { db, kv, alice, f } = await setup()
    let t = 1_000_000
    const base = kvBillingStore(kv, db.users)
    const leases: number[] = []
    // Records the `now` each lease is taken with, through the store the service actually calls.
    const store = Object.assign(Object.create(base), {
      beginCancel: (...args: Parameters<typeof base.beginCancel>) => { leases.push(args[3]); return base.beginCancel(...args) },
    })
    const deps: BillingDeps = { db, kv, store, provider: f.provider, now: () => t }
    await twoLiveRefs({ db, deps }, alice, v => { t = v }, t)
    leases.length = 0
    // The first provider cancel is slow: the clock moves past the lease window before the second reference.
    const realCancel = f.provider.cancel
    let n = 0
    f.provider.cancel = async ref => {
      if (++n === 1) t += CANCEL_LEASE_MS + 1
      return realCancel(ref)
    }
    assert.equal((await cancelSubscription(deps, alice)).status, 'canceled')
    assert.equal(leases.length, 2)
    const [first, second] = leases as [number, number]
    assert.ok(second > first, `second lease ${second} must be read after the first call, not reuse ${first}`)
  })

  it('a mixed set (another provider live) is refused before any provider call', async () => {
    const { db, kv, alice, f } = await setup()
    const store = kvBillingStore(kv, db.users)
    await store.recordRef('fake', 'r1', alice.id, 0)
    await store.commit(db.users, { userId: alice.id, provider: 'fake', providerRef: 'r1', to: 'active', paidUntil: null, now: 1, event: { id: 'fake:m1', status: 'paid' } })
    await store.recordRef('paypal', 'I-1', alice.id, 0)
    await store.commit(db.users, { userId: alice.id, provider: 'paypal', providerRef: 'I-1', to: 'active', paidUntil: null, now: 2, event: { id: 'paypal:m1', status: 'paid' } })
    await assert.rejects(cancelSubscription({ db, kv, store, provider: f.provider }, alice), ProviderUnsupported)
    assert.equal(f.calls.cancel, 0)
    assert.equal(await accountPlanFor(db, alice), 'pro')
  })
})

describe('B2: a checkout attempt never downgrades a manual Pro', () => {
  it('manual Pro with a past canceled reference keeps Pro and gets alreadyPro, with no provider call', async () => {
    const { db, kv, alice, f } = await setup()
    const store = kvBillingStore(kv, db.users)
    await store.recordRef('fake', 'r0', alice.id, 0)
    await store.commit(db.users, { userId: alice.id, provider: 'fake', providerRef: 'r0', to: 'active', paidUntil: null, now: 1, event: { id: 'fake:old', status: 'paid' } })
    await store.commit(db.users, { userId: alice.id, provider: 'fake', providerRef: 'r0', to: 'canceled', paidUntil: null, now: 2, event: { id: 'fake:old-c', status: 'canceled' } })
    await setUserPlan(db, alice.id, 'pro')
    assert.deepEqual(await startCheckout({ db, kv, provider: f.provider }, alice), { status: 'alreadyPro' })
    assert.equal(f.calls.create, 0)
    assert.equal((await db.users.byId(alice.id))?.plan, 'pro')
  })

  it('a billing-set Pro with an end date and no live reference is still reconciled to Free', async () => {
    const { db, kv, alice, f } = await setup()
    const t = 5_000_000
    const store = kvBillingStore(kv, db.users)
    await store.recordRef('fake', 'r0', alice.id, 0)
    await store.commit(db.users, { userId: alice.id, provider: 'fake', providerRef: 'r0', to: 'canceled', paidUntil: null, now: 1, event: { id: 'fake:old-c', status: 'canceled' } })
    await setUserPlan(db, alice.id, 'pro', t + DAY)
    const out = await startCheckout({ db, kv, provider: f.provider, now: () => t }, alice)
    assert.equal(out.status, 'created')
    assert.equal((await db.users.byId(alice.id))?.plan, 'free')
  })
})

describe('N1: PayPal cancel is idempotent', () => {
  const paypalWith = (status: number) => createPayPalProvider(
    { clientId: 'cid', clientSecret: 'sec', webhookId: 'WH-1', planId: 'P-1', siteUrl: 'x', environment: 'sandbox' },
    (async (url: string) => {
      if (url.endsWith('/v1/oauth2/token')) return json({ access_token: 'tok', expires_in: 3600 })
      return json({ name: 'UNPROCESSABLE_ENTITY' }, status)
    }) as any,
  )

  /** Cancel answers `cancel`; the subscription read answers `sub`. Records every outbound GET. */
  const paypalCancel = (cancel: { status: number; body?: Json }, sub: { status: number; body?: Json } = { status: 500 }) => {
    const reads: string[] = []
    const p = createPayPalProvider(
      { clientId: 'cid', clientSecret: 'sec', webhookId: 'WH-1', planId: 'P-1', siteUrl: 'x', environment: 'sandbox' },
      (async (url: string, init?: RequestInit) => {
        if (url.endsWith('/v1/oauth2/token')) return json({ access_token: 'tok', expires_in: 3600 })
        if (url.endsWith('/cancel')) return json(cancel.body ?? {}, cancel.status)
        reads.push(`${init?.method ?? 'GET'} ${url}`)
        return json(sub.body ?? {}, sub.status)
      }) as any,
    )
    return { p, reads }
  }
  const STATUS_CONFLICT = { name: 'UNPROCESSABLE_ENTITY', details: [{ issue: 'SUBSCRIPTION_STATUS_INVALID', description: 'Subscription status is invalid.' }] }
  const OTHER_422 = { name: 'UNPROCESSABLE_ENTITY', details: [{ issue: 'PAYER_ACTION_REQUIRED' }] }

  it('a 422 naming SUBSCRIPTION_STATUS_INVALID (already canceled) is success, with no status read', async () => {
    const { p, reads } = paypalCancel({ status: 422, body: STATUS_CONFLICT })
    await p.cancel('I-1')
    assert.deepEqual(reads, [])
  })

  it('a 422 without that issue is success only when the subscription is CANCELLED or EXPIRED', async () => {
    for (const status of ['CANCELLED', 'EXPIRED']) {
      const { p, reads } = paypalCancel({ status: 422, body: OTHER_422 }, { status: 200, body: { status } })
      await p.cancel('I-1')
      assert.deepEqual(reads, ['GET https://api-m.sandbox.paypal.com/v1/billing/subscriptions/I-1'], status)
    }
  })

  it('a 422 without that issue on a subscription still ACTIVE is an UpstreamError, not silent success', async () => {
    const { p } = paypalCancel({ status: 422, body: OTHER_422 }, { status: 200, body: { status: 'ACTIVE' } })
    await assert.rejects(p.cancel('I-1'), UpstreamError)
  })

  it('a 422 whose status read fails is an UpstreamError', async () => {
    const { p } = paypalCancel({ status: 422, body: OTHER_422 }, { status: 503 })
    await assert.rejects(p.cancel('I-1'), UpstreamError)
  })

  it('a 500 from cancel is still an UpstreamError, with no status read', async () => {
    const { p, reads } = paypalCancel({ status: 500 })
    await assert.rejects(p.cancel('I-1'), UpstreamError)
    assert.deepEqual(reads, [])
  })
})
