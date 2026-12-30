import type { BrowserContext, Page } from '@playwright/test'
import { test, expect, open } from './support/fixtures'

test('market.overview: indices, category tables, Chile indicators and news render from quotes', async ({ page, api }) => {
  await open(page, '/terminal')
  // The title says how unusual today is, and the first index is drawn as a mountain.
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/today$/)
  await expect(page.getByRole('link', { name: /^S&P 500:/ })).toBeVisible()
  await expect(page.getByRole('img', { name: /^S&P 500, last weeks/ })).toBeVisible()
  for (const title of ['Equities', 'Forex', 'Bonds', 'Commodities', 'Crypto']) {
    await expect(page.getByText(title, { exact: true }).first()).toBeVisible()
  }
  const apple = page.getByRole('table', { name: /Equities quotes/ }).getByRole('row', { name: /AAPL/ })
  await expect(apple).toContainText(/Quiet|Normal|Lively|Strong/)
  await expect(apple.getByTestId('mountain')).toBeVisible()
  // Yields, index levels and FX rates are not amounts in the user's currency.
  const bondPrice = page.getByRole('table', { name: /Bonds quotes/ }).locator('tbody tr').first().getByRole('cell').first()
  await expect(bondPrice).toHaveText(/^\d[\d.,]*%$/)
  const fxPrice = page.getByRole('table', { name: /Forex quotes/ }).locator('tbody tr').first().getByRole('cell').first()
  await expect(fxPrice).toHaveText(/^\d[\d.,]*$/)
  await expect(page.getByText('Markets close higher on test earnings')).toBeVisible()
  await expect(page.getByText('Unit of account (UF)')).toBeVisible()
  // One batched quote request feeds the whole page.
  expect(api.callsTo('/api/quote')).toHaveLength(1)
  expect(api.callsTo('/api/closes')).toHaveLength(1)
})

test('market.chile-retry: a failed Chile indicators load offers a retry that recovers', async ({ page, api }) => {
  api.failChile = true
  await open(page, '/terminal')
  const alert = page.getByRole('alert').filter({ hasText: 'Chilean indicators could not be loaded' })
  await expect(alert).toBeVisible()
  api.failChile = false
  await alert.getByRole('button', { name: 'Retry' }).click()
  await expect(alert).toBeHidden()
  await expect(page.getByText('Unit of account (UF)')).toBeVisible()
})

test('market.open-stock: clicking a ticker in a market table opens its stock page', async ({ page }) => {
  await open(page, '/terminal')
  await page.getByRole('link', { name: /^AAPL - / }).first().click()
  await expect(page).toHaveURL(/\/terminal\/stock\/AAPL$/)
  await expect(page.locator('#stock-heading')).toHaveText('AAPL')
})

async function expectNoHydrationMismatch(page: Page, context: BrowserContext, baseURL: string | undefined, locale: 'en' | 'es') {
  await context.addCookies([{ name: 'kalmate-locale', value: locale, url: baseURL! }])
  const mismatches: string[] = []
  page.on('console', (m) => { if (/hydration/i.test(m.text())) mismatches.push(m.text()) })
  await open(page, '/terminal')
  await expect(page.getByRole('banner')).toBeVisible()
  expect(mismatches).toEqual([])
}

test('market.hydration-en: the terminal hydrates without mismatches in English', async ({ page, context, baseURL }) => {
  await expectNoHydrationMismatch(page, context, baseURL, 'en')
})

test('market.hydration-es: the terminal hydrates without mismatches in Spanish', async ({ page, context, baseURL }) => {
  await expectNoHydrationMismatch(page, context, baseURL, 'es')
})
