// Picks the payment provider by name and builds it from configuration. A provider whose keys are
// missing is "not configured": the routes answer 503 instead of failing later.
import { createFlowProvider, type FetchLike } from './flow.ts'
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

/** The provider configured from `env`, or null when its keys are missing. Never throws on bad config. */
export function providerFromEnv(name: BillingProviderName, env: Env, siteUrl: string, fetchImpl?: FetchLike): BillingProvider | null {
  if (name === 'fake') {
    // Test-only; never in production (see utils/billing/fake.ts).
    if (env.BILLING_FAKE_PROVIDER !== '1' || env.NODE_ENV === 'production' || !env.BILLING_FAKE_SECRET) return null
    return createFakeProvider({ secret: env.BILLING_FAKE_SECRET, checkoutBase: `${siteUrl}/terminal/pricing` })
  }
  if (name === 'flow') {
    const apiKey = env.FLOW_API_KEY
    const secretKey = env.FLOW_SECRET_KEY
    if (!apiKey || !secretKey) return null
    const price = Number(env.FLOW_PRICE_PRO_CLP ?? DEFAULT_FLOW_PRICE_PRO_CLP)
    return createFlowProvider({
      apiKey,
      secretKey,
      environment: env.FLOW_ENVIRONMENT,
      siteUrl,
      priceClp: { free: 0, pro: price } as Record<PlanId, number>,
    }, fetchImpl)
  }
  const clientId = env.PAYPAL_CLIENT_ID
  const clientSecret = env.PAYPAL_CLIENT_SECRET
  const webhookId = env.PAYPAL_WEBHOOK_ID
  const planId = env.PAYPAL_PLAN_ID
  if (!clientId || !clientSecret || !webhookId || !planId) return null
  return createPayPalProvider({ clientId, clientSecret, webhookId, planId, environment: env.PAYPAL_ENVIRONMENT, siteUrl }, fetchImpl)
}
