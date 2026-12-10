// Billing against the real server with the test-only fake provider (BILLING_FAKE_PROVIDER=1, set in
// playwright.config.ts). Nothing here is mocked: accounts, plans and webhooks go through the real routes.
// The UI only offers Flow and PayPal, so the test sends its checkout as provider "fake" (routeFakeCheckout).
// Production code is untouched.
import { test as base, expect, type Page } from '@playwright/test'
import { PRICING, newUser, open, register, routeFakeCheckout, providerWebhook, payWithFake } from './support/billing-helpers'

// Fails the test on uncaught page errors. Unlike the default fixtures, this does not mock the API.
const test = base.extend<{ pageErrors: string[] }>({
  pageErrors: [async ({ page }, use) => {
    const errors: string[] = []
    page.on('pageerror', e => errors.push(e.message))
    await use(errors)
    expect(errors, 'uncaught page errors').toEqual([])
  }, { auto: true }],
  page: async ({ page }, use) => {
    await page.addInitScript(() => {
      try { localStorage.setItem('kalmate-pipeline-tutorial', 'done') } catch { /* ignore */ }
    })
    await use(page)
  },
})

test('billing.signed-out-login: signed out, Get Pro goes to login and back to pricing after registering', async ({ page }) => {
  await open(page, PRICING)
  await expect(page.getByTestId('pricing-title')).toBeVisible()
  await page.getByTestId('get-pro-signin').click()
  await expect(page).toHaveURL(/\/login\?redirect=\/terminal\/pricing$/)
  await page.getByTestId('account-mode').click()
  const user = newUser()
  await page.locator('#account-username').fill(user.username)
  await page.locator('#account-password').fill(user.password)
  await page.locator('form button[type="submit"]').click()
  await expect(page).toHaveURL(/\/terminal\/pricing$/)
  await expect(page.getByTestId('pay-flow')).toBeVisible()
  await expect(page.getByTestId('plan-free')).toHaveAttribute('data-current', 'true')
})

test('billing.checkout-paid: fake checkout, paid webhook, /billing/return succeeds and pricing shows Pro', async ({ page, request, baseURL }) => {
  await register(page, PRICING)
  await expect(page).toHaveURL(/\/terminal\/pricing$/)
  await payWithFake(page, request, baseURL!, 'b@example.com')
  await open(page, PRICING)
  await expect(page.getByTestId('plan-pro')).toHaveAttribute('data-current', 'true')
  await expect(page.getByTestId('pro-badge')).toBeVisible()
  await expect(page.getByTestId('pay-flow')).toHaveCount(0)
})

test('billing.pipeline-lock: the Forecast node is locked before paying and unlocked after; SMA, EMA and RSI stay free', async ({ page, request, baseURL }) => {
  await register(page, PRICING)
  await open(page, '/terminal/pipeline')
  await expect(page.getByTestId('node-forecastNode')).toHaveAttribute('data-locked', 'true')
  // SMA, EMA and RSI are Free nodes.
  for (const type of ['smaIndicator', 'emaIndicator', 'rsiIndicator']) {
    await expect(page.getByTestId(`node-${type}`)).not.toHaveAttribute('data-locked', 'true')
  }
  await payWithFake(page, request, baseURL!, 'c@example.com')
  await open(page, '/terminal/pipeline')
  await expect(page.getByTestId('node-forecastNode')).not.toHaveAttribute('data-locked', 'true')
})

test('billing.pricing-table: the comparison lists the real limits and makes no real-time or unlimited-runs claim', async ({ page }) => {
  await open(page, PRICING)
  const rows = page.getByTestId('pricing-row')
  await expect(rows.filter({ hasText: 'AI pipeline generation' })).toContainText('5 / day')
  await expect(rows.filter({ hasText: 'AI pipeline generation' })).toContainText('100 / day')
  await expect(rows.filter({ hasText: 'Saved pipelines' })).toContainText('Unlimited')
  await expect(rows.filter({ hasText: 'may be delayed' })).toHaveCount(1)
  await expect(page.getByText('Unlimited pipeline runs')).toHaveCount(0)
  await expect(rows.filter({ hasText: /real-time/i })).toHaveCount(0)
})

test('billing.checkout-once: double-clicking Pay sends one checkout request', async ({ page, baseURL }) => {
  await register(page, PRICING)
  const counts = await routeFakeCheckout(page, baseURL!)
  await open(page, PRICING)
  await page.getByTestId('flow-email').fill('d@example.com')
  await page.getByTestId('pay-flow').dblclick()
  await page.waitForURL(/\/terminal\/pricing\?.*ref=fake-/)
  expect(counts.checkouts).toBe(1)
})

test('billing.cancel-to-free: cancel with confirm returns the account to Free; double-click sends one cancel', async ({ page, request, baseURL }) => {
  await register(page, PRICING)
  await payWithFake(page, request, baseURL!, 'e@example.com')
  await open(page, PRICING)
  await expect(page.getByTestId('plan-pro')).toHaveAttribute('data-current', 'true')

  let cancels = 0
  page.on('request', (r) => {
    if (r.method() === 'POST' && r.url().endsWith('/api/billing/cancel')) cancels++
  })
  await page.getByTestId('cancel-open').click()
  await page.getByTestId('cancel-confirm').dblclick()
  // The cancel downgrades at once, so the confirmation shows on the Free page.
  await expect(page.getByTestId('cancel-done')).toBeVisible()
  await expect(page.getByTestId('cancel-done')).toBeFocused()
  await expect(page.getByTestId('plan-free')).toHaveAttribute('data-current', 'true')
  await expect(page.getByTestId('plan-pro')).toHaveAttribute('data-current', 'false')
  await expect(page.getByTestId('manage-subscription')).toHaveCount(0)
  expect(cancels).toBe(1)

  await open(page, PRICING)
  await expect(page.getByTestId('plan-free')).toHaveAttribute('data-current', 'true')
  await expect(page.getByTestId('manage-subscription')).toHaveCount(0)
})

test('billing.logout: after logout pricing shows the signed-out state', async ({ page }) => {
  await register(page, PRICING)
  await open(page, '/login')
  await page.getByTestId('account-signout').click()
  await open(page, PRICING)
  await expect(page.getByTestId('get-pro-signin')).toBeVisible()
  await expect(page.getByTestId('pay-options')).toHaveCount(0)
})

test('billing.safe-redirect: open-redirect attempts stay on this site', async ({ page, baseURL }) => {
  const host = new URL(baseURL!).host
  for (const target of ['//evil.com', '/\\evil.com', 'https://evil.com', '/.//evil.com', '/..//evil.com', '/%2e%2e//evil.com']) {
    await register(page, target)
    await expect(page).toHaveURL(/\/terminal\/portfolio$/)
    expect(new URL(page.url()).host).toBe(host)
    await page.context().clearCookies()
  }
})
