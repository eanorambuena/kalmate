// Billing use cases: checkout, cancel and webhook application. Pure over injected deps (account db,
// KV, provider) so the routes stay thin and the tests run the same code the routes run.
//
// Idempotency rules:
//  - Checkout: one pending checkout per account for PENDING_TTL_MS. Repeats return the same URL, and
//    an account that is already Pro gets alreadyPro without any provider call.
//  - Cancel: moves the subscription active -> canceling -> canceled under the account lock, so the
//    provider's cancel runs at most once. Already canceled, free or pending-with-nothing-paid is a no-op.
//  - Webhooks: applied once per (provider, providerRef, status). A repeat is acknowledged and ignored.
//  - All of the above run under a per-account lock. The lock is in-process only, so across Worker
//    isolates the guarantee is best effort; the KV records still prevent double work in the common case.
import { setUserPlan, accountPlanFor, type AccountUser } from '../auth/accounts.ts'
import type { KvLike } from '../auth/kv.ts'
import type { AccountDb } from '../auth/users.ts'
import { ProviderUnsupported, type BillingProvider, type VerifiedEvent } from './gateway.ts'
import type { PlanId } from './plans.ts'

export const PENDING_TTL_MS = 15 * 60 * 1000

export type SubState = 'pending' | 'active' | 'canceling' | 'canceled'

export interface SubRecord {
  provider: string
  ref: string
  state: SubState
  url?: string
  at: number
}

export interface BillingDeps {
  db: AccountDb
  kv: KvLike
  provider: BillingProvider
  now?: () => number
}

export type CheckoutOutcome =
  | { status: 'created' | 'pending'; url: string }
  | { status: 'alreadyPro' }

export type CancelOutcome = { status: 'canceled' | 'noop' }

const subKey = (userId: string) => `billing:sub:${userId}`
const refKey = (provider: string, ref: string) => `billing:ref:${provider}:${ref}`
const eventKey = (provider: string, ref: string, status: string) => `billing:event:${provider}:${ref}:${status}`

// Per-account serialisation. Each caller waits for the previous one to finish.
const locks = new Map<string, Promise<unknown>>()

export function withUserLock<T>(userId: string, fn: () => Promise<T>): Promise<T> {
  const prev = locks.get(userId) ?? Promise.resolve()
  const run = prev.catch(() => undefined).then(fn)
  const tail = run.catch(() => undefined)
  locks.set(userId, tail)
  void tail.then(() => {
    if (locks.get(userId) === tail) locks.delete(userId)
  })
  return run
}

export async function getSub(kv: KvLike, userId: string): Promise<SubRecord | null> {
  const raw = await kv.get(subKey(userId))
  if (!raw) return null
  try {
    return JSON.parse(raw) as SubRecord
  } catch {
    return null
  }
}

async function putSub(kv: KvLike, userId: string, record: SubRecord): Promise<void> {
  await kv.put(subKey(userId), JSON.stringify(record))
}

/** The account that created a provider reference, from our own records. Used by webhook verification. */
export function ownerLookup(kv: KvLike, provider: string) {
  return async (ref: string) => kv.get(refKey(provider, ref))
}

/** Starts (or returns the already running) Pro checkout for the signed-in account. */
export async function startCheckout(deps: BillingDeps, user: AccountUser, plan: PlanId = 'pro'): Promise<CheckoutOutcome> {
  const { db, kv, provider } = deps
  const now = deps.now?.() ?? Date.now()
  return withUserLock(user.id, async () => {
    if (await accountPlanFor(db, user) === 'pro') return { status: 'alreadyPro' }
    const sub = await getSub(kv, user.id)
    if (sub?.state === 'pending' && sub.url && now - sub.at < PENDING_TTL_MS) {
      return { status: 'pending', url: sub.url }
    }
    const created = await provider.createCheckout({ id: user.id, username: user.username }, plan)
    await kv.put(refKey(provider.id, created.providerRef), user.id)
    await putSub(kv, user.id, { provider: provider.id, ref: created.providerRef, state: 'pending', url: created.url, at: now })
    return { status: 'created', url: created.url }
  })
}

/** Cancels the account's subscription. The provider is called at most once; repeats are successful no-ops. */
export async function cancelSubscription(deps: BillingDeps, user: AccountUser): Promise<CancelOutcome> {
  const { kv, provider } = deps
  return withUserLock(user.id, async () => {
    const sub = await getSub(kv, user.id)
    if (!sub || sub.state === 'canceled' || sub.state === 'canceling') return { status: 'noop' }
    if (sub.state === 'pending') {
      // Nothing has been paid yet, so there is nothing to cancel at the provider.
      await putSub(kv, user.id, { ...sub, state: 'canceled' })
      return { status: 'canceled' }
    }
    if (sub.provider !== provider.id) throw new ProviderUnsupported('subscription belongs to another provider')
    await putSub(kv, user.id, { ...sub, state: 'canceling' })
    try {
      await provider.cancel(sub.ref)
    } catch (err) {
      await putSub(kv, user.id, { ...sub, state: 'active' })
      throw err
    }
    await putSub(kv, user.id, { ...sub, state: 'canceled' })
    return { status: 'canceled' }
  })
}

/** Applies a verified provider event to the account it belongs to. Repeats are ignored. */
export async function applyBillingEvent(deps: BillingDeps, event: VerifiedEvent): Promise<{ applied: boolean }> {
  const { db, kv, provider } = deps
  return withUserLock(event.userId, async () => {
    const key = eventKey(provider.id, event.providerRef, event.status)
    if (await kv.get(key)) return { applied: false }
    const sub = await getSub(kv, event.userId)
    if (event.status === 'paid') {
      await setUserPlan(db, event.userId, 'pro')
      if (sub?.ref === event.providerRef) await putSub(kv, event.userId, { ...sub, state: 'active' })
    } else {
      await setUserPlan(db, event.userId, 'free')
      if (sub?.ref === event.providerRef) await putSub(kv, event.userId, { ...sub, state: 'canceled' })
    }
    await kv.put(key, '1')
    return { applied: true }
  })
}
