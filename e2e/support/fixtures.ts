import { test as base, expect, type Page } from '@playwright/test'
import { mockApi, type MockApi } from './mock'

interface Options {
  /** Uncaught page errors (message substrings) a test knowingly lives with; pin each one in its own test.fail test. */
  ignoredPageErrors: string[]
}

interface Fixtures {
  /** In-memory API plus blocked third parties. Mutate its state before navigating to seed a test. */
  api: MockApi
  /** Uncaught page errors; the test fails on teardown if any were thrown. */
  pageErrors: string[]
}

export const test = base.extend<Fixtures & Options>({
  ignoredPageErrors: [[], { option: true }],
  // Auto: every test is offline and deterministic whether or not it inspects the mock.
  api: [async ({ page }, use) => {
    await use(await mockApi(page))
  }, { auto: true }],
  pageErrors: [async ({ page, ignoredPageErrors }, use) => {
    const errors: string[] = []
    page.on('pageerror', (e) => {
      if (!ignoredPageErrors.some(m => e.message.includes(m))) errors.push(e.message)
    })
    await use(errors)
    expect(errors, 'uncaught page errors').toEqual([])
  }, { auto: true }],
  page: async ({ page }, use) => {
    // The pipeline tutorial opens on a first visit; every spec starts as a returning user.
    await page.addInitScript(() => {
      try { localStorage.setItem('kalmate-pipeline-tutorial', 'done') } catch { /* ignore */ }
    })
    await use(page)
  },
})

export { expect }

/** Navigates and waits until Nuxt has hydrated, so clicks reach real handlers. */
export async function open(page: Page, path: string) {
  await page.goto(path)
  await settle(page)
}

/** Waits for the current page (e.g. after a full-page navigation caused by a click) to be interactive. */
export async function settle(page: Page) {
  // Dev mode lazily loads chunks (and may reload once after optimizing dependencies); let that settle.
  await page.waitForLoadState('networkidle')
  // Hydrated = the Vue app is mounted on #__nuxt and Nuxt finished hydrating (dev exposes useNuxtApp globally).
  await page.waitForFunction(() => {
    const mounted = !!(document.querySelector('#__nuxt') as any)?.__vue_app__
    const nuxt = (window as any).useNuxtApp?.()
    return mounted && (nuxt ? nuxt.isHydrating === false : document.readyState === 'complete')
  })
}
