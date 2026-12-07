// Server-side payment gateway contract. Every provider (Flow, PayPal, a test fake) implements this;
// routes and the billing service only see this interface, so swapping providers never touches them.
// Pure types plus the error classes the service recognises, and small helpers. No I/O here.
import type { PlanId } from './plans.ts'

export type BillingStatus = 'paid' | 'canceled' | 'failed'

/**
 * A webhook after the provider's signature or status check passed.
 *  - `userId` is the account the reference belongs to (from our own records).
 *  - `providerRef` is the checkout or subscription the event is about; only that row changes.
 *  - `eventId` is the provider's own unique id for this event (PayPal's webhook event id, or Flow's
 *    token and status). It is the dedupe key, so every distinct event applies once, in order.
 *  - `paidUntil` (ms) ends a one-time payment's entitlement. Null means it renews until canceled.
 */
export interface VerifiedEvent {
  userId: string
  status: BillingStatus
  providerRef: string
  eventId: string
  paidUntil?: number | null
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
   * Verifies an inbound webhook and returns the event. Returns null for events we do not act on.
   * Throws WebhookRejected only for a definite negative (bad signature, unknown or mismatched account,
   * malformed body). Any other failure, such as a non-2xx or a network error from the provider, throws
   * UpstreamError so the provider retries.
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

/** Thrown when a webhook is definitively rejected: a bad signature, a malformed body, an unknown or mismatched account. */
export class WebhookRejected extends Error {
  constructor(message = 'webhookRejected') {
    super(message)
    this.name = 'WebhookRejected'
  }
}

/** Thrown when the provider could not be reached or answered with a non-2xx status. The caller should retry. */
export class UpstreamError extends Error {
  constructor(message = 'upstream') {
    super(message)
    this.name = 'UpstreamError'
  }
}

/**
 * The HTTP status for a failed webhook. 400 only for a definite rejection (the provider should not retry).
 * 502 for everything else (the provider should retry). 503 is reserved for "provider not configured".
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

/** Constant-time string equality for secrets. Compares every byte of equal-length inputs. */
export function timingSafeEqual(a: string, b: string): boolean {
  const enc = new TextEncoder()
  const x = enc.encode(a)
  const y = enc.encode(b)
  let diff = x.length ^ y.length
  const n = Math.max(x.length, y.length)
  for (let i = 0; i < n; i++) diff |= (x[i] ?? 0) ^ (y[i] ?? 0)
  return diff === 0
}

/** HMAC-SHA256 hex digest with Web Crypto (available on Cloudflare Workers and Node). */
export async function hmacSha256Hex(secret: string, message: string): Promise<string> {
  const enc = new TextEncoder()
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(message))
  return [...new Uint8Array(sig)].map(b => b.toString(16).padStart(2, '0')).join('')
}
