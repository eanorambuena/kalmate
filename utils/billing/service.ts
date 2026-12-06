// Billing use cases: checkout, cancel and webhook application. Pure over injected deps (account db,
// store, provider) so the routes stay thin and the tests run the same code the routes run.
//
// Idempotency rules (each is one conditional write in the store, see utils/billing/store.ts):
//  - Checkout: the caller that claims the slot calls the provider; everyone else returns the URL the
//    winner stored, or waits briefly for it. An account that is already Pro gets alreadyPro.
//  - Cancel: active -> canceling is a conditional write; only its winner calls the provider.
//  - Webhooks: a conditional insert of the event id; a repeat is acknowledged and not applied again.
import { setUserPlan, accountPlanFor, type AccountUser } from '../auth/accounts.ts'
import type { KvLike } from '../auth/kv.ts'
import type { AccountDb } from '../auth/users.ts'
import { ProviderUnsupported, type BillingProvider, type VerifiedEvent } from './gateway.ts'
import { PENDING_TTL_MS, kvBillingStore, type BillingStore, type SubRow } from './store.ts'
import type { PlanId } from './plans.ts'

export { PENDING_TTL_MS }

export interface BillingDeps {
  db: AccountDb
  kv: KvLike
  /** Defaults to the KV store over `kv`; routes pass the D1 store when it is bound. */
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

const WAIT_STEP_MS = 50
const WAIT_STEPS = 40

const sleep = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms))

function resolveStore(deps: BillingDeps): BillingStore {
  return deps.store ?? kvBillingStore(deps.kv)
}

/** The account that created a provider reference, from our own records. Used by webhook verification. */
export function ownerLookup(store: BillingStore, provider: string) {
  return (ref: string) => store.ownerOf(provider, ref)
}

/**
 * Starts (or returns the already running) checkout for the signed-in account. `payerEmail` is passed
 * to the provider only for this request; nothing stores it.
 */
export async function startCheckout(
  deps: BillingDeps,
  user: AccountUser,
  plan: PlanId = 'pro',
  payerEmail?: string,
): Promise<CheckoutOutcome> {
  const { db, provider } = deps
  const store = resolveStore(deps)
  const now = deps.now?.() ?? Date.now()
  if (await accountPlanFor(db, user) === 'pro') return { status: 'alreadyPro' }

  for (let step = 0; step <= WAIT_STEPS; step++) {
    if (await store.claimCheckout(user.id, provider.id, now, PENDING_TTL_MS)) {
      return createAndRecord(store, provider, user, plan, payerEmail, now)
    }
    const row: SubRow | null = await store.getSub(user.id)
    if (row?.status === 'pending' && row.checkoutUrl) return { status: 'pending', url: row.checkoutUrl }
    if (row?.status === 'active' || row?.status === 'canceling') return { status: 'alreadyPro' }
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
    throw err
  }
  // Record the reference before the URL is stored, so a payment made from that URL can always be
  // attributed, even if this claim has been superseded by the time the write lands.
  await store.recordRef(provider.id, created.providerRef, user.id, claimedAt)
  await store.finishCheckout(user.id, claimedAt, created.providerRef, created.url)
  return { status: 'created', url: created.url }
}

/** Cancels the account's subscription. The provider is called at most once; repeats are successful no-ops. */
export async function cancelSubscription(deps: BillingDeps, user: AccountUser): Promise<CancelOutcome> {
  const { provider } = deps
  const store = resolveStore(deps)
  const now = deps.now?.() ?? Date.now()
  const row = await store.getSub(user.id)
  if (!row || row.status === 'canceled' || row.status === 'canceling') return { status: 'noop' }
  if (row.status === 'pending') {
    // Nothing has been paid yet, so there is nothing to cancel at the provider.
    return (await store.transition(user.id, 'pending', 'canceled', now)) ? { status: 'canceled' } : { status: 'noop' }
  }
  if (row.provider !== provider.id) throw new ProviderUnsupported('subscription belongs to another provider')
  // Only one caller can move active -> canceling; every other concurrent cancel finds it not active.
  if (!(await store.transition(user.id, 'active', 'canceling', now))) return { status: 'noop' }
  try {
    await provider.cancel(row.providerRef ?? '')
  } catch (err) {
    await store.transition(user.id, 'canceling', 'active', now)
    throw err
  }
  await store.transition(user.id, 'canceling', 'canceled', now)
  return { status: 'canceled' }
}

/** Applies a verified provider event to the account it belongs to. Repeats are ignored. */
export async function applyBillingEvent(deps: BillingDeps, event: VerifiedEvent): Promise<{ applied: boolean }> {
  const { db, provider } = deps
  const store = resolveStore(deps)
  const now = deps.now?.() ?? Date.now()
  const eventId = `${provider.id}:${event.providerRef}:${event.status}`
  const claimed = await store.claimEvent(eventId, {
    provider: provider.id,
    providerRef: event.providerRef,
    userId: event.userId,
    status: event.status,
  }, now)
  if (!claimed) return { applied: false }
  try {
    if (event.status === 'paid') {
      await setUserPlan(db, event.userId, 'pro')
      await store.setStatusForRef(event.userId, event.providerRef, 'active', now)
    } else {
      await setUserPlan(db, event.userId, 'free')
      await store.setStatusForRef(event.userId, event.providerRef, 'canceled', now)
    }
  } catch (err) {
    // Let the provider's retry apply it again; setting the plan twice is harmless.
    await store.releaseEvent(eventId)
    throw err
  }
  return { applied: true }
}
