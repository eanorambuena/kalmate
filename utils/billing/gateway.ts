// Server-side payment gateway contract. Every provider (Flow, PayPal, a test fake) implements this;
// routes and the billing service only see this interface, so swapping providers never touches them.
// Pure types plus the one error the service recognises. No I/O here.
import type { PlanId } from './plans.ts'

export type BillingStatus = 'paid' | 'canceled' | 'failed'

/** A webhook after the provider's signature or status check passed. `userId` is the account it applies to. */
export interface VerifiedEvent {
  userId: string
  status: BillingStatus
  /** The provider's own id for the payment or subscription. Used as the idempotency key. */
  providerRef: string
}

/** The part of an inbound request a provider needs to verify it. Headers are lowercase. */
export interface WebhookRequest {
  headers: Record<string, string | undefined>
  body: string
}

export interface CheckoutAccount {
  id: string
  username: string
  /** The payer's email, only when the request supplied one (Flow requires it). Never stored. */
  email?: string
}

export interface CheckoutResult {
  /** Where the browser is sent to pay or approve. */
  url: string
  /** The provider's id for this checkout or subscription; webhooks carry it back. */
  providerRef: string
}

/** Resolves a provider reference to the account that created it, from our own records. */
export type OwnerLookup = (providerRef: string) => Promise<string | null>

export interface BillingProvider {
  readonly id: string
  /** Creates a checkout for `plan` for this account. Never called with a client-chosen price or plan. */
  createCheckout(user: CheckoutAccount, plan: PlanId): Promise<CheckoutResult>
  /**
   * Verifies an inbound webhook (signature, or a status lookup at the provider) and returns the event.
   * Returns null for events we do not act on. Throws when verification fails. `ownerOf` says which
   * account a providerRef belongs to; a claim in the payload that names another account must throw.
   */
  verifyWebhook(req: WebhookRequest, ownerOf: OwnerLookup): Promise<VerifiedEvent | null>
  /** Cancels a recurring subscription at the provider. Throws ProviderUnsupported when the provider has none. */
  cancel(subscriptionRef: string): Promise<void>
}

/** Thrown by a provider that cannot do the operation (e.g. one-time payments have nothing to cancel). */
export class ProviderUnsupported extends Error {
  constructor(message = 'unsupported') {
    super(message)
    this.name = 'ProviderUnsupported'
  }
}

/** Thrown when a webhook fails verification or names an account other than the one that owns it. */
export class WebhookRejected extends Error {
  constructor(message = 'webhookRejected') {
    super(message)
    this.name = 'WebhookRejected'
  }
}

/**
 * The HTTP status for a failed webhook. 400 when the event is malformed or fails verification (the
 * provider should not retry it). 502 when verification could not be completed because an upstream
 * call failed (the provider should retry). 503 is reserved for "provider not configured".
 */
export function webhookErrorStatus(err: unknown): 400 | 502 {
  return err instanceof WebhookRejected ? 400 : 502
}

/** Parses a webhook body as a JSON object. Anything else is a rejected event, not an outage. */
export function parseWebhookJson<T extends object>(body: string): T {
  let data: unknown
  try {
    data = JSON.parse(body)
  } catch {
    throw new WebhookRejected('malformed json')
  }
  if (typeof data !== 'object' || data === null || Array.isArray(data)) throw new WebhookRejected('malformed json')
  return data as T
}

/** HMAC-SHA256 hex digest with Web Crypto (available on Cloudflare Workers and Node). */
export async function hmacSha256Hex(secret: string, message: string): Promise<string> {
  const enc = new TextEncoder()
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(message))
  return [...new Uint8Array(sig)].map(b => b.toString(16).padStart(2, '0')).join('')
}
