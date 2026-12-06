import { test, expect, open } from './support/fixtures'

test('screener.initial: opening the screener runs the default query and lists results', async ({ page, api }) => {
  await open(page, '/terminal/screener')
  await expect(page.getByRole('link', { name: 'NVDA' })).toBeVisible()
  expect(api.callsTo('/api/screener')[0]!.query).toMatchObject({ q: 'technology stocks', sortBy: 'regularMarketChange', sortDir: 'desc' })
})

test('screener.presets: a preset button re-runs the screen with its query and sort', async ({ page, api }) => {
  await open(page, '/terminal/screener')
  await page.getByRole('button', { name: 'Top Losers' }).click()
  await expect.poll(() => api.callsTo('/api/screener').length).toBe(2)
  expect(api.callsTo('/api/screener')[1]!.query).toMatchObject({ q: 'stock market', sortBy: 'regularMarketChangePercent', sortDir: 'asc' })
  await expect(page.locator('#scr-query')).toHaveValue('stock market')
})

test('screener.filters: custom price range, sort and order are sent when pressing SCREEN', async ({ page, api }) => {
  await open(page, '/terminal/screener')
  await page.locator('#scr-query').fill('banks')
  await page.locator('#scr-min').fill('10')
  await page.locator('#scr-max').fill('250')
  await page.locator('#scr-sort').selectOption('regularMarketPrice')
  await page.locator('#scr-dir').selectOption('asc')
  await page.getByRole('button', { name: 'SCREEN' }).click()
  await expect.poll(() => api.callsTo('/api/screener').length).toBe(2)
  expect(api.callsTo('/api/screener')[1]!.query).toMatchObject({
    q: 'banks', minPrice: '10', maxPrice: '250', sortBy: 'regularMarketPrice', sortDir: 'asc',
  })
})

test('screener.open-stock: a result row links to its stock page', async ({ page }) => {
  await open(page, '/terminal/screener')
  await page.getByRole('link', { name: 'MSFT' }).click()
  await expect(page).toHaveURL(/\/terminal\/stock\/MSFT$/)
})
