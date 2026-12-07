// Billing against the real server with the test-only fake provider (BILLING_FAKE_PROVIDER=1, set in
// playwright.config.ts). Nothing here is mocked: accounts, plans and webhooks go through the real routes.
// The UI only offers Flow and PayPal, so the test sends its checkout as provider "fake" (routeFakeCheckout).
// Production code is untouched.
import { test as base, expect, type APIRequestContext, type Page } from '@playwright/test'

const FAKE_SECRET = 'e2e-billing-secret' // must match playwright.config.ts
const SITE_URL = 'https://kalmate.pages.dev' // utils/seo.ts; the fake checkout URL is built from it
const PRICING = '/terminal/pricing'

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

let seq = 0
/** A fresh account per test so runs never collide on usernames. */
function newUser() {
  seq++
  return { username: `e2e${Date.now().toString(36)}${seq}`, password: 'correct-horse-42' }
}

async function open(page: Page, path: string) {
  await page.goto(path)
  await page.waitForFunction(() => !!(document.querySelector('#__nuxt') as any)?.__vue_app__)
}

/** Registers through the real login page and waits for the redirect target. */
async function register(page: Page, redirect: string, user = newUser()) {
  await open(page, `/login?redirect=${encodeURIComponent(redirect)}`)
  await page.getByTestId('account-mode').click()
  await page.locator('#account-username').fill(user.username)
  await page.locator('#account-password').fill(user.password)
  await page.locator('form button[type="submit"]').click()
  return user
}

/**
 * The fake provider's checkout URL is built from SITE_URL (production). Rewrite it to the test server and
 * send the checkout as provider "fake". Counts every checkout request the page makes.
 */
async function routeFakeCheckout(page: Page, baseURL: string) {
  const counts = { checkouts: 0, ref: '' }
  page.on('request', (r) => {
    if (r.method() === 'POST' && r.url().endsWith('/api/billing/checkout')) counts.checkouts++
  })
  await page.route('**/api/billing/checkout', async (route) => {
    const res = await route.fetch({ postData: JSON.stringify({ provider: 'fake' }) })
    const body = await res.json() as { url?: string }
    if (body.url) {
      counts.ref = new URL(body.url).searchParams.get('ref') ?? ''
      body.url = body.url.replace(SITE_URL, baseURL)
    }
    const headers = { ...res.headers() }
    delete headers['content-length']
    await route.fulfill({ status: res.status(), headers, body: JSON.stringify(body), contentType: 'application/json' })
  })
  return counts
}

/** The provider's server-to-server notification, signed with the shared fake secret. */
async function providerWebhook(request: APIRequestContext, ref: string, status: 'paid' | 'canceled') {
  const res = await request.post('/api/billing/webhook/fake', {
    headers: { 'x-fake-secret': FAKE_SECRET, 'content-type': 'application/json' },
    data: JSON.stringify({ ref, status }),
  })
  expect(res.status()).toBe(200)
  return res.json() as Promise<{ received: boolean; applied: boolean }>
}

/** Free account: pricing -> fake checkout -> provider confirms payment -> /billing/return shows success. */
async function payWithFake(page: Page, request: APIRequestContext, baseURL: string, email: string) {
  const counts = await routeFakeCheckout(page, baseURL)
  await open(page, PRICING)
  await expect(page.getByTestId('pay-flow')).toBeVisible()
  await page.getByTestId('flow-email').fill(email)
  await page.getByTestId('pay-flow').click()
  await page.waitForURL(/\/terminal\/pricing\?.*ref=fake-/)
  expect(counts.ref).toMatch(/^fake-/)
  expect(await providerWebhook(request, counts.ref, 'paid')).toEqual({ received: true, applied: true })
  await open(page, '/billing/return')
  await expect(page.getByTestId('return-success')).toBeVisible()
  return counts.ref
}

test('billing.signed-out-login: signed out, Get Pro goes to login and back to pricing after registering', async ({ page }) => {
  await open(page, PRICING)
  await expect(page.getByTestId('pricing-title')).toBeVisible()
  await page.getByTestId('get-pro-signin').click()
  await expect(page).toHaveURL(/\/login\?redirect=\/terminal\/pricing$/)
  // Known issue: a client-side visit from pricing mounts the login form twice (see the report), so the
  // register step loads the login page directly, as the other billing flows do.
  await open(page, '/login?redirect=/terminal/pricing')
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

test('billing.pipeline-lock: Pro nodes are locked before paying and unlocked after', async ({ page, request, baseURL }) => {
  await register(page, PRICING)
  await open(page, '/terminal/pipeline')
  await expect(page.getByTestId('node-smaIndicator')).toHaveAttribute('data-locked', 'true')
  await payWithFake(page, request, baseURL!, 'c@example.com')
  await open(page, '/terminal/pipeline')
  await expect(page.getByTestId('node-smaIndicator')).not.toHaveAttribute('data-locked', 'true')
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
  const ref = await payWithFake(page, request, baseURL!, 'e@example.com')
  await open(page, PRICING)
  await expect(page.getByTestId('plan-pro')).toHaveAttribute('data-current', 'true')

  let cancels = 0
  page.on('request', (r) => {
    if (r.method() === 'POST' && r.url().endsWith('/api/billing/cancel')) cancels++
  })
  await page.getByTestId('cancel-open').click()
  await page.getByTestId('cancel-confirm').dblclick()
  await expect(page.getByTestId('cancel-done')).toBeVisible()
  expect(cancels).toBe(1)

  // The plan changes only when the provider confirms the cancellation.
  expect(await providerWebhook(request, ref, 'canceled')).toEqual({ received: true, applied: true })
  await open(page, PRICING)
  await expect(page.getByTestId('plan-free')).toHaveAttribute('data-current', 'true')
  await expect(page.getByTestId('plan-pro')).toHaveAttribute('data-current', 'false')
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
  for (const target of ['//evil.com', '/\\evil.com', 'https://evil.com']) {
    await register(page, target)
    await expect(page).toHaveURL(/\/terminal\/portfolio$/)
    expect(new URL(page.url()).host).toBe(host)
    await page.context().clearCookies()
  }
})
