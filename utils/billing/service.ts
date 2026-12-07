// Billing use cases: checkout, cancel and webhook application. Pure over injected deps (account db,
// store, provider) so the routes stay thin and the tests run the same code the routes run.
//
// State model (see utils/billing/store.ts):
//  - Each provider reference (checkout or subscription) has its own row. An event changes only its own row.
//  - The plan is recomputed from all of the account's rows, so a stale or superseded reference cannot
//    downgrade an account that is paid through another reference.
//  - Every event is deduplicated by the provider's own event id and applied atomically with the plan.
//
// Idempotency:
//  - Checkout: one caller holds the slot and calls the provider; others return its URL or get CheckoutInProgress.
//  - Cancel: active -> canceling is a conditional write with a lease; only its winner calls the provider.
//  - Webhooks: applied once per provider event id, in one batch with the plan write.
import { accountPlanFor, setUserPlan, type AccountUser } from '../auth/accounts.ts'
import type { KvLike } from '../auth/kv.ts'
import type { AccountDb } from '../auth/users.ts'
import { ProviderUnsupported, type BillingProvider, type VerifiedEvent } from './gateway.ts'
import { CANCEL_LEASE_MS, PENDING_TTL_MS, kvBillingStore, type BillingStore, type RefChange, type RefStatus, type SubRow } from './store.ts'
import type { PlanId } from './plans.ts'

export { PENDING_TTL_MS, CANCEL_LEASE_MS }

export interface BillingDeps {
  db: AccountDb
  kv: KvLike
  /** Defaults to the KV store over `kv`; routes pass the store picked for the request. */
  store?: BillingStore
  provider: BillingProvider
  now?: () => number
}

export type CheckoutOutcome =
  | { status: 'created' | 'pending'; url: string }
  | { status: 'alreadyPro' }

export type CancelOutcome = { status: 'canceled' | 'noop' }

/** Another caller holds the checkout slot and has not produced a URL within the wait. Retry later. */
export class CheckoutInProgress extends Error {
  constructor(message = 'checkoutInProgress') {
    super(message)
    this.name = 'CheckoutInProgress'
  }
}

/** The provider failed while creating a checkout (non-2xx, timeout, network). The route answers 502. */
export class ProviderFailed extends Error {
  constructor(cause: unknown) {
    super('billingProviderFailed')
    this.name = 'ProviderFailed'
    this.cause = cause
  }
}

const WAIT_STEP_MS = 50
const WAIT_STEPS = 40

const sleep = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms))

function resolveStore(deps: Pick<BillingDeps, 'db' | 'kv' | 'store'>): BillingStore {
  return deps.store ?? kvBillingStore(deps.kv, deps.db.users)
}

/** The account that created a provider reference, from our own records. Used by webhook verification. */
export function ownerLookup(store: BillingStore, provider: string) {
  return (ref: string) => store.ownerOf(provider, ref)
}

/**
 * If the plan says Pro but no paid reference still entitles the account (a Flow period ended), set it to Free.
 * Accounts with no paid history are left alone, so a plan granted some other way is not undone.
 */
async function reconcilePlan(deps: BillingDeps, store: BillingStore, user: AccountUser, now: number): Promise<void> {
  if (await accountPlanFor(deps.db, user, now) !== 'pro') return
  if (await store.planState(user.id, now) === 'lapsed') await setUserPlan(deps.db, user.id, 'free')
}

/**
 * Starts (or returns the already running) checkout for the signed-in account. `payerEmail` is passed to the
 * provider only for this request; nothing stores it.
 */
export async function startCheckout(
  deps: BillingDeps,
  user: AccountUser,
  plan: PlanId = 'pro',
  payerEmail?: string,
): Promise<CheckoutOutcome> {
  const { provider } = deps
  const store = resolveStore(deps)
  const now = deps.now?.() ?? Date.now()
  await reconcilePlan(deps, store, user, now)
  if (await accountPlanFor(deps.db, user, now) === 'pro') return { status: 'alreadyPro' }

  for (let step = 0; step <= WAIT_STEPS; step++) {
    if (await store.claimCheckout(user.id, provider.id, now, PENDING_TTL_MS)) {
      return createAndRecord(store, provider, user, plan, payerEmail, now)
    }
    const row: SubRow | null = await store.getSub(user.id)
    if (row?.status === 'pending' && row.checkoutUrl) return { status: 'pending', url: row.checkoutUrl }
    // The winner is still calling the provider, or the slot is momentarily unclaimable. Wait and retry.
    if (step < WAIT_STEPS) await sleep(WAIT_STEP_MS)
  }
  throw new CheckoutInProgress()
}

async function createAndRecord(
  store: BillingStore,
  provider: BillingProvider,
  user: AccountUser,
  plan: PlanId,
  payerEmail: string | undefined,
  claimedAt: number,
): Promise<CheckoutOutcome> {
  let created
  try {
    created = await provider.createCheckout({ id: user.id, username: user.username, email: payerEmail }, plan)
  } catch (err) {
    await store.releaseCheckout(user.id, claimedAt)
    throw new ProviderFailed(err)
  }
  // Record the reference before the URL is stored, so a payment made from that URL can always be attributed.
  await store.recordRef(provider.id, created.providerRef, user.id, claimedAt)
  await store.finishCheckout(user.id, claimedAt, created.providerRef, created.url)
  return { status: 'created', url: created.url }
}

/**
 * Cancels the account's current subscription. The provider is called at most once per lease; a repeat
 * while the cancel is in flight is a no-op, and a cancel that was left behind (its lease expired) is taken over.
 */
export async function cancelSubscription(
  deps: Omit<BillingDeps, 'provider'> & { provider: BillingProvider | null },
  user: AccountUser,
): Promise<CancelOutcome> {
  const { db, provider } = deps
  const store = resolveStore(deps)
  const now = deps.now?.() ?? Date.now()
  const live = await store.findCancelable(user.id, now)
  if (!live) {
    return (await store.cancelPending(user.id, now)) ? { status: 'canceled' } : { status: 'noop' }
  }
  if (!provider || live.provider !== provider.id) throw new ProviderUnsupported('subscription belongs to another provider')
  if (!(await store.beginCancel(user.id, live.provider, live.providerRef, now, CANCEL_LEASE_MS))) return { status: 'noop' }
  try {
    await provider.cancel(live.providerRef)
  } catch (err) {
    await store.revertCancel(user.id, live.provider, live.providerRef)
    throw err
  }
  await store.commit(db.users, {
    userId: user.id,
    provider: live.provider,
    providerRef: live.providerRef,
    to: 'canceled',
    paidUntil: null,
    now,
  })
  return { status: 'canceled' }
}

/** Maps a verified event to the state its reference moves to. */
function changeFor(provider: string, event: VerifiedEvent, now: number): RefChange {
  const base = { userId: event.userId, provider, providerRef: event.providerRef, now }
  const eventId = `${provider}:${event.eventId}`
  if (event.status === 'paid') {
    return { ...base, to: 'active', paidUntil: event.paidUntil ?? null, event: { id: eventId, status: 'paid' } }
  }
  if (event.status === 'canceled') {
    return { ...base, to: 'canceled', paidUntil: null, event: { id: eventId, status: 'canceled' } }
  }
  // A failed payment (Flow rejection) affects only a checkout that has not been paid yet.
  return { ...base, to: 'failed' as RefStatus, paidUntil: null, onlyFromPending: true, event: { id: eventId, status: 'failed' } }
}

/**
 * Applies a verified provider event to the reference it names, and recomputes the account's plan in the same
 * atomic step. A repeat of the same provider event applies nothing.
 */
export async function applyBillingEvent(deps: BillingDeps, event: VerifiedEvent): Promise<{ applied: boolean }> {
  const { db, provider } = deps
  const store = resolveStore(deps)
  const now = deps.now?.() ?? Date.now()
  const applied = await store.commit(db.users, changeFor(provider.id, event, now))
  return { applied }
}
