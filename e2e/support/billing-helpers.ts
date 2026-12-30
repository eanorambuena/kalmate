// Shared billing helpers for the e2e suites. Real server: accounts, checkout and webhooks go through the
// real routes; only the payment provider is the test-only fake (BILLING_FAKE_PROVIDER=1, see playwright.config.ts).
import { expect, type APIRequestContext, type Page } from '@playwright/test'

export const FAKE_SECRET = 'e2e-billing-secret' // must match playwright.config.ts
export const PRICING = '/terminal/pricing'

let seq = 0
/** A fresh account per test so runs never collide on usernames. */
export function newUser() {
  seq++
  return { username: `e2e${Date.now().toString(36)}${seq}`, password: 'correct-horse-42' }
}

export async function open(page: Page, path: string) {
  await page.goto(path)
  // Clicks and typing before hydration ends are lost, so wait for it to finish, not only for the app to mount.
  await page.waitForFunction(() => {
    const nuxt = (window as any).useNuxtApp?.()
    return !!(document.querySelector('#__nuxt') as any)?.__vue_app__ && (nuxt ? nuxt.isHydrating === false : document.readyState === 'complete')
  })
}

/** Registers through the real login page and waits for the redirect target. */
export async function register(page: Page, redirect: string, user = newUser()) {
  await open(page, `/login?redirect=${encodeURIComponent(redirect)}`)
  await page.getByTestId('account-mode').click()
  await page.locator('#account-username').fill(user.username)
  await page.locator('#account-password').fill(user.password)
  // Wait for the auth call and the navigation away from /login. Returning on the click alone let the next
  // navigation cut the sign-in off, so the account was not signed in when the next page loaded.
  const answered = page.waitForResponse(r => r.request().method() === 'POST' && /\/api\/auth\/(login|register)$/.test(new URL(r.url()).pathname))
  await page.locator('form button[type="submit"]').click()
  await answered
  await page.waitForURL(url => !url.pathname.startsWith('/login'))
  return user
}

/** Sends the page's checkout as provider "fake" and counts every checkout request the page makes. */
export async function routeFakeCheckout(page: Page, baseURL: string) {
  const counts = { checkouts: 0, ref: '' }
  page.on('request', (r) => {
    if (r.method() === 'POST' && r.url().endsWith('/api/billing/checkout')) counts.checkouts++
  })
  await page.route('**/api/billing/checkout', async (route) => {
    // Keep the UI's body (email included) and only name the test provider.
    const original = JSON.parse(route.request().postData() ?? '{}') as Record<string, unknown>
    const res = await route.fetch({ postData: JSON.stringify({ ...original, provider: 'fake' }) })
    const body = await res.json() as { url?: string }
    if (body.url) counts.ref = new URL(body.url, baseURL).searchParams.get('ref') ?? ''
    const headers = { ...res.headers() }
    delete headers['content-length']
    await route.fulfill({ status: res.status(), headers, body: JSON.stringify(body), contentType: 'application/json' })
  })
  return counts
}

/** The provider's server-to-server notification, signed with the shared fake secret. */
export async function providerWebhook(request: APIRequestContext, ref: string, status: 'paid' | 'canceled') {
  const res = await request.post('/api/billing/webhook/fake', {
    headers: { 'x-fake-secret': FAKE_SECRET, 'content-type': 'application/json' },
    data: JSON.stringify({ ref, status }),
  })
  expect(res.status()).toBe(200)
  return res.json() as Promise<{ received: boolean; applied: boolean }>
}

/** Free account: pricing -> fake checkout -> provider confirms payment -> /billing/return shows success. */
export async function payWithFake(page: Page, request: APIRequestContext, baseURL: string, email: string) {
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

