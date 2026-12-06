import { test, expect, open } from './support/fixtures'
import { PORTFOLIO_KEY, seedPrivateData, storedList } from './support/mock'

const seed = [
  { id: 'h-seed-1', symbol: 'AAPL', shares: 10, avgPrice: 100, createdAt: '2026-01-01T00:00:00Z' },
  { id: 'h-seed-2', symbol: 'MSFT', shares: 5, avgPrice: 200, createdAt: '2026-01-01T00:00:00Z' },
]

test('portfolio.empty: with no holdings the table invites adding one', async ({ page }) => {
  await open(page, '/terminal/portfolio')
  await expect(page.getByText('No positions. Add one above.')).toBeVisible()
})

test('portfolio.summary: holdings show live price, P&L per row and the portfolio summary', async ({ page, api }) => {
  await seedPrivateData(page, { portfolio: seed })
  await open(page, '/terminal/portfolio')
  const row = page.getByRole('row', { name: /AAPL/ })
  await expect(row).toBeVisible()
  await expect(page.locator('[aria-live="polite"]').filter({ hasText: 'Total' }).first()).toBeVisible()
  await expect(page.getByText('...')).toHaveCount(0)
  // Prices come from the quote route in one batch; holdings are never fetched from the server.
  expect(api.callsTo('/api/quote').some(c => c.query.symbols === 'AAPL,MSFT')).toBe(true)
  expect(api.callsTo('/api/portfolio')).toHaveLength(0)
})

test('portfolio.add: filling the form adds a position to this browser', async ({ page, api }) => {
  await open(page, '/terminal/portfolio')
  await page.locator('#pos-symbol').fill('nvda')
  await page.locator('#pos-shares').fill('3')
  await page.locator('#pos-price').fill('120.5')
  await page.getByRole('button', { name: 'ADD' }).click()
  await expect(page.getByText('NVDA added')).toBeVisible()
  await expect(page.getByRole('row', { name: /NVDA/ })).toBeVisible()
  expect(await storedList(page, PORTFOLIO_KEY)).toMatchObject([{ symbol: 'NVDA', shares: 3, avgPrice: 120.5 }])
  expect(api.callsTo('/api/portfolio')).toHaveLength(0)
})

test('portfolio.persist: positions survive a reload in the same browser', async ({ page }) => {
  await open(page, '/terminal/portfolio')
  await page.locator('#pos-symbol').fill('amd')
  await page.locator('#pos-shares').fill('2')
  await page.locator('#pos-price').fill('90')
  await page.getByRole('button', { name: 'ADD' }).click()
  await expect(page.getByText('AMD added')).toBeVisible()
  await page.reload()
  await expect(page.getByRole('row', { name: /AMD/ })).toBeVisible()
})

test('portfolio.validation: submitting an incomplete form shows an error and stores nothing', async ({ page }) => {
  await open(page, '/terminal/portfolio')
  await page.locator('#pos-symbol').fill('AAPL')
  await page.getByRole('button', { name: 'ADD' }).click()
  await expect(page.getByText('Fill in all fields')).toBeVisible()
  expect(await storedList(page, PORTFOLIO_KEY)).toBeNull()
})

test('portfolio.invalid: a malformed symbol is rejected and stores nothing', async ({ page }) => {
  await open(page, '/terminal/portfolio')
  await page.locator('#pos-symbol').fill('BAD SYM')
  await page.locator('#pos-shares').fill('1')
  await page.locator('#pos-price').fill('10')
  await page.getByRole('button', { name: 'ADD' }).click()
  await expect(page.getByText('Check the symbol (letters, digits, . ^ = -), shares and price')).toBeVisible()
  expect(await storedList(page, PORTFOLIO_KEY)).toBeNull()
})

test('portfolio.remove: deleting a position asks to confirm, then removes it', async ({ page }) => {
  await seedPrivateData(page, { portfolio: seed })
  await open(page, '/terminal/portfolio')
  const row = page.getByRole('row', { name: /AAPL/ })
  await row.getByTitle('Delete').click()
  await row.getByRole('button', { name: 'Del', exact: false }).first().click()
  await expect(page.getByText('Position deleted')).toBeVisible()
  await expect(page.getByRole('row', { name: /AAPL/ })).toHaveCount(0)
  expect((await storedList(page, PORTFOLIO_KEY))?.map(h => h.symbol)).toEqual(['MSFT'])
})

test('portfolio.symbol-suggest: typing a symbol suggests matches that fill the field', async ({ page }) => {
  await open(page, '/terminal/portfolio')
  await page.locator('#pos-symbol').fill('ms')
  await page.getByRole('button', { name: /MSFT/ }).click()
  await expect(page.locator('#pos-symbol')).toHaveValue('MSFT')
})
