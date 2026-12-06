// Picks the payment provider by name and builds it from configuration. A provider whose keys or required
// settings are missing is "not configured": the routes answer 503 instead of failing later. Nothing defaults
// silently: the provider environment must be named, and a missing one is logged by name (never its value).
import { createFlowProvider, DEFAULT_FLOW_PRO_PERIOD_DAYS, type FetchLike } from './flow.ts'
import { createPayPalProvider } from './paypal.ts'
import type { BillingProvider } from './gateway.ts'
import type { PlanId } from './plans.ts'
import { createFakeProvider } from './fake.ts'

export const BILLING_PROVIDER_NAMES = ['flow', 'paypal', 'fake'] as const
export type BillingProviderName = (typeof BILLING_PROVIDER_NAMES)[number]

export function isBillingProviderName(x: unknown): x is BillingProviderName {
  return typeof x === 'string' && (BILLING_PROVIDER_NAMES as readonly string[]).includes(x)
}

/** Flow price in whole CLP. Override with FLOW_PRICE_PRO_CLP. */
export const DEFAULT_FLOW_PRICE_PRO_CLP = 9990

export type Env = Record<string, string | undefined>

const ENVIRONMENTS = ['sandbox', 'live'] as const

/** The provider environment, or null when it is missing or not one of the two known values. */
export function environmentFrom(value: string | undefined): 'sandbox' | 'live' | null {
  return (ENVIRONMENTS as readonly string[]).includes(value ?? '') ? value as 'sandbox' | 'live' : null
}

function notConfigured(name: string, reason: string): null {
  console.warn(`billing: ${name} is not configured: ${reason}`)
  return null
}

/** Whether the test-only fake provider may be built: explicit test environment, flag and secret, never on the main branch. */
export function fakeAllowed(env: Env): boolean {
  return env.BILLING_ENV === 'test'
    && env.BILLING_FAKE_PROVIDER === '1'
    && !!env.BILLING_FAKE_SECRET
    && env.NODE_ENV !== 'production'
    && env.CF_PAGES_BRANCH !== 'main'
}

/** Flow's period length in days. FLOW_PRO_PERIOD_DAYS, default 30. An invalid value falls back with a warning. */
export function flowPeriodDays(env: Env): number {
  if (env.FLOW_PRO_PERIOD_DAYS === undefined || env.FLOW_PRO_PERIOD_DAYS === '') return DEFAULT_FLOW_PRO_PERIOD_DAYS
  const days = Number(env.FLOW_PRO_PERIOD_DAYS)
  if (Number.isInteger(days) && days > 0) return days
  console.warn(`billing: FLOW_PRO_PERIOD_DAYS must be a positive whole number; using ${DEFAULT_FLOW_PRO_PERIOD_DAYS}`)
  return DEFAULT_FLOW_PRO_PERIOD_DAYS
}

/** The provider configured from `env`, or null when it is not configured. Never throws on bad config. */
export function providerFromEnv(name: BillingProviderName, env: Env, siteUrl: string, fetchImpl?: FetchLike): BillingProvider | null {
  if (name === 'fake') {
    if (!fakeAllowed(env)) return null
    return createFakeProvider({ secret: env.BILLING_FAKE_SECRET!, checkoutBase: `${siteUrl}/terminal/pricing` })
  }
  if (name === 'flow') {
    const apiKey = env.FLOW_API_KEY
    const secretKey = env.FLOW_SECRET_KEY
    if (!apiKey || !secretKey) return null
    const environment = environmentFrom(env.FLOW_ENVIRONMENT)
    if (!environment) return notConfigured('flow', 'FLOW_ENVIRONMENT must be set to "sandbox" or "live"')
    const price = Number(env.FLOW_PRICE_PRO_CLP ?? DEFAULT_FLOW_PRICE_PRO_CLP)
    return createFlowProvider({
      apiKey,
      secretKey,
      environment,
      siteUrl,
      periodDays: flowPeriodDays(env),
      priceClp: { free: 0, pro: price } as Record<PlanId, number>,
    }, fetchImpl)
  }
  const clientId = env.PAYPAL_CLIENT_ID
  const clientSecret = env.PAYPAL_CLIENT_SECRET
  const webhookId = env.PAYPAL_WEBHOOK_ID
  const planId = env.PAYPAL_PLAN_ID
  if (!clientId || !clientSecret || !webhookId || !planId) return null
  const environment = environmentFrom(env.PAYPAL_ENVIRONMENT)
  if (!environment) return notConfigured('paypal', 'PAYPAL_ENVIRONMENT must be set to "sandbox" or "live"')
  return createPayPalProvider({ clientId, clientSecret, webhookId, planId, environment, siteUrl }, fetchImpl)
}
