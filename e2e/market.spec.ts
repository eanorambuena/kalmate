import { test, expect, open } from './support/fixtures'

test('market.overview: indices, category tables, Chile indicators and news render from quotes', async ({ page, api }) => {
  await open(page, '/terminal')
  await expect(page.getByText('MARKET INDICES')).toBeVisible()
  await expect(page.getByRole('link', { name: /^S&P 500:/ })).toBeVisible()
  for (const title of ['EQUITIES', 'FOREX', 'BONDS', 'COMMODITIES', 'CRYPTO']) {
    await expect(page.getByText(title, { exact: true }).first()).toBeVisible()
  }
  await expect(page.getByRole('table', { name: /EQUITIES quotes/ })).toBeVisible()
  await expect(page.getByText('Markets close higher on test earnings')).toBeVisible()
  await expect(page.getByText('Unit of account (UF)')).toBeVisible()
  // One batched quote request feeds the whole page.
  expect(api.callsTo('/api/quote')).toHaveLength(1)
})

test('market.open-stock: clicking a ticker in a market table opens its stock page', async ({ page }) => {
  await open(page, '/terminal')
  await page.getByRole('link', { name: /^AAPL - / }).first().click()
  await expect(page).toHaveURL(/\/terminal\/stock\/AAPL$/)
  await expect(page.getByRole('heading', { name: 'AAPL' })).toBeVisible()
})
