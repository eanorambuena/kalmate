// The checkout request body: `{ provider: 'flow' | 'paypal' | 'fake', email?: string }`.
// Plans are never read from the body. `email` is required for Flow and ignored for the other providers.
import { isBillingProviderName, type BillingProviderName } from './registry.ts'

export const PAYER_EMAIL_MAX = 254

// Deliberately simple: one @, no spaces or angle brackets, a dot in the domain. Flow does the real check.
const EMAIL_RE = /^[^\s@<>()[\],;:"\\]+@[^\s@<>()[\],;:"\\]+\.[^\s@<>()[\],;:"\\]{2,}$/

export function isValidPayerEmail(value: unknown): value is string {
  return typeof value === 'string' && value.length <= PAYER_EMAIL_MAX && EMAIL_RE.test(value)
}

export type CheckoutInput =
  | { ok: true; provider: BillingProviderName; email?: string }
  | { ok: false; error: 'billingProviderInvalid' | 'billingEmailInvalid' }

export function parseCheckoutInput(body: unknown): CheckoutInput {
  if (typeof body !== 'object' || body === null) return { ok: false, error: 'billingProviderInvalid' }
  const { provider, email } = body as { provider?: unknown; email?: unknown }
  if (!isBillingProviderName(provider)) return { ok: false, error: 'billingProviderInvalid' }

  const given = typeof email === 'string' ? email.trim() : email
  const absent = given === undefined || given === null || given === ''
  if (provider === 'flow') {
    if (absent || !isValidPayerEmail(given)) return { ok: false, error: 'billingEmailInvalid' }
    return { ok: true, provider, email: given }
  }
  // Other providers do not take a payer email. If one is sent anyway it must still be well formed.
  if (!absent && !isValidPayerEmail(given)) return { ok: false, error: 'billingEmailInvalid' }
  return { ok: true, provider }
}
