import { test, expect, open } from './support/fixtures'

const seed = [
  { id: 'h-seed-1', symbol: 'AAPL', shares: 10, avgPrice: 100, createdAt: '2026-01-01T00:00:00Z' },
  { id: 'h-seed-2', symbol: 'MSFT', shares: 5, avgPrice: 200, createdAt: '2026-01-01T00:00:00Z' },
]

test('portfolio.empty: with no holdings the page invites adding one', async ({ page }) => {
  await open(page, '/terminal/portfolio')
  await expect(page.getByText('No positions yet. Add one to track its value and your gain or loss.')).toBeVisible()
})

test('portfolio.summary: holdings show live price, P&L per row and the portfolio summary', async ({ page, api }) => {
  api.portfolio.push(...seed)
  await open(page, '/terminal/portfolio')
  const row = page.getByRole('row', { name: /AAPL/ })
  await expect(row).toBeVisible()
  await expect(page.getByTestId('portfolio-total')).toContainText('$')
  await expect(page.getByRole('img', { name: /Value of your current positions/ })).toBeVisible()
  await expect(page.getByText('...')).toHaveCount(0)
})

test('portfolio.add: filling the form adds a position through the API', async ({ page, api }) => {
  await open(page, '/terminal/portfolio')
  await page.locator('#pos-symbol').fill('nvda')
  await page.locator('#pos-shares').fill('3')
  await page.locator('#pos-price').fill('120.5')
  await page.getByRole('button', { name: 'Add', exact: true }).click()
  await expect(page.getByText('NVDA added')).toBeVisible()
  await expect(page.getByRole('row', { name: /NVDA/ })).toBeVisible()
  expect(api.portfolio).toMatchObject([{ symbol: 'NVDA', shares: 3, avgPrice: 120.5 }])
})

test('portfolio.validation: submitting an incomplete form shows an error and sends nothing', async ({ page, api }) => {
  await open(page, '/terminal/portfolio')
  await page.locator('#pos-symbol').fill('AAPL')
  await page.getByRole('button', { name: 'Add', exact: true }).click()
  await expect(page.getByText('Fill in all fields')).toBeVisible()
  expect(api.callsTo('/api/portfolio').filter(c => c.method === 'POST')).toHaveLength(0)
})

test('portfolio.remove: deleting a position asks to confirm, then removes it', async ({ page, api }) => {
  api.portfolio.push(...seed)
  await open(page, '/terminal/portfolio')
  const row = page.getByRole('row', { name: /AAPL/ })
  await row.getByTitle('Delete').click()
  await row.getByRole('button', { name: 'Confirm: delete AAPL' }).click()
  await expect(page.getByText('Position deleted')).toBeVisible()
  await expect(page.getByRole('row', { name: /AAPL/ })).toHaveCount(0)
  expect(api.portfolio.map(h => h.symbol)).toEqual(['MSFT'])
})

test('portfolio.symbol-suggest: typing a symbol suggests matches that fill the field', async ({ page }) => {
  await open(page, '/terminal/portfolio')
  await page.locator('#pos-symbol').fill('ms')
  await page.getByRole('button', { name: /MSFT/ }).click()
  await expect(page.locator('#pos-symbol')).toHaveValue('MSFT')
})

test('portfolio.example: the empty state explains an example and can fill it into the form', async ({ page, api }) => {
  await open(page, '/terminal/portfolio')
  await expect(page.getByTestId('portfolio-example')).toContainText('10 shares of AAPL')
  await page.getByTestId('portfolio-fill-example').click()
  await expect(page.locator('#pos-symbol')).toHaveValue('AAPL')
  expect(api.portfolio).toHaveLength(0)
})

test('portfolio.signed-out: without an account the page shows an example and links to sign in', async ({ page, api }) => {
  api.user = null
  await open(page, '/terminal/portfolio')
  await expect(page.getByTestId('sign-in-prompt')).toContainText('10 Apple shares bought at $150')
  await expect(page.getByRole('link', { name: 'Sign in or create an account' })).toHaveAttribute('href', '/login?next=/terminal/portfolio')
})
