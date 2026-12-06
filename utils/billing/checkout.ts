/**
 * The pricing flow as a small state machine (plans → methods → activate) plus the
 * `PaymentProvider` interface. Pages render a state and send events; they never decide steps or
 * plans themselves, so a real provider (Stripe, Mercado Pago…) plugs in by implementing
 * `PaymentProvider` without touching the page.
 */
import type { PlanId } from './plans.ts'

export type CheckoutStep = 'plans' | 'methods' | 'activate'

export type CheckoutState =
  | { step: 'plans' }
  | { step: 'methods' }
  | { step: 'activate'; methodId: string }

export type CheckoutEvent =
  | { type: 'upgrade' }
  | { type: 'selectMethod'; methodId: string }
  | { type: 'back' }
  | { type: 'activated' }
  | { type: 'reset' }

export const INITIAL_CHECKOUT: CheckoutState = { step: 'plans' }

/**
 * Next state. Unknown or out-of-place events leave the state as it is.
 * `back` goes one step back: activate → methods → plans.
 */
export function checkoutReducer(
  state: CheckoutState,
  event: CheckoutEvent,
  methodIds: readonly string[],
): CheckoutState {
  switch (event.type) {
    case 'upgrade':
      return state.step === 'plans' ? { step: 'methods' } : state
    case 'selectMethod':
      return state.step === 'methods' && methodIds.includes(event.methodId)
        ? { step: 'activate', methodId: event.methodId }
        : state
    case 'back':
      if (state.step === 'activate') return { step: 'methods' }
      if (state.step === 'methods') return { step: 'plans' }
      return state
    case 'activated':
    case 'reset':
      return INITIAL_CHECKOUT
    default:
      return state
  }
}

/** A way to pay, as data. Text is looked up by `id` in `pricing.methods.<id>.*`, never stored here. */
export interface PaymentMethod {
  id: string
  icon: string
  color: string
  /** External page where the payment happens, if any. */
  url?: string
  /** Address shown for manual transfers, if any. */
  email?: string
  /** QR image path, if any. */
  qr?: string
}

export type ActivationResult =
  | { status: 'active'; plan: PlanId }
  | { status: 'pending' }
  | { status: 'failed'; reason: string }

export interface PaymentProvider {
  id: string
  methods: readonly PaymentMethod[]
  /**
   * Called when the user confirms they paid with `methodId`. A real provider verifies the
   * payment (or returns `pending` until a webhook does) before returning `active`.
   */
  activate(methodId: string): Promise<ActivationResult>
}

const CONTACT_EMAIL = 'eanorambuena@uc.cl'

/**
 * Today's provider: manual payment through external links, then the user activates Pro on the
 * honor system. Nothing is verified; see `server/utils/entitlements.ts`.
 */
export const honorProvider: PaymentProvider = {
  id: 'honor',
  methods: [
    { id: 'buda', icon: '₿', color: '#00c853', url: 'https://www.buda.com/link/eanorambuena' },
    {
      id: 'mach',
      icon: 'M',
      color: '#00a3ff',
      url: 'https://app.soymach.com/rF2V/vv4l7jpk',
      email: CONTACT_EMAIL,
      qr: '/qr-mach.jpg',
    },
    { id: 'github', icon: '♥', color: '#ff69b4', url: 'https://github.com/sponsors/eanorambuena' },
  ],
  async activate(methodId) {
    if (!this.methods.some(m => m.id === methodId)) return { status: 'failed', reason: 'unknownMethod' }
    return { status: 'active', plan: 'pro' }
  },
}

/** Runs the reducer and the provider together; `onPlan` persists an activated plan. */
export function createCheckout(provider: PaymentProvider, onPlan: (plan: PlanId) => void) {
  let state: CheckoutState = INITIAL_CHECKOUT
  const ids = provider.methods.map(m => m.id)
  const send = (event: CheckoutEvent) => (state = checkoutReducer(state, event, ids))
  return {
    get state() {
      return state
    },
    send,
    method(): PaymentMethod | undefined {
      const current = state
      return current.step === 'activate' ? provider.methods.find(m => m.id === current.methodId) : undefined
    },
    async activate(): Promise<ActivationResult> {
      if (state.step !== 'activate') return { status: 'failed', reason: 'noMethod' }
      const result = await provider.activate(state.methodId)
      if (result.status === 'active') {
        onPlan(result.plan)
        send({ type: 'activated' })
      }
      return result
    },
  }
}
