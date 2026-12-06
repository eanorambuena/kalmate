import { test, expect, open } from './support/fixtures'

test('stock.quote-chart: quote details and the candlestick chart render', async ({ page }) => {
  await open(page, '/terminal/stock/AAPL')
  await expect(page.getByRole('heading', { name: 'AAPL' })).toBeVisible()
  await expect(page.getByText('AAPL Test Corp')).toBeVisible()
  await expect(page.getByText('Prev Close:')).toBeVisible()
  await expect(page.getByText('$2,500.00B')).toBeVisible()
  await expect(page.locator('canvas').first()).toBeVisible()
})

test('stock.range: switching the range refetches history with the matching interval', async ({ page, api }) => {
  await open(page, '/terminal/stock/AAPL')
  await expect(page.getByRole('button', { name: '1mo range' })).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: '1d range' }).click()
  await expect(page.getByRole('button', { name: '1d range' })).toHaveAttribute('aria-pressed', 'true')
  await expect.poll(() => api.callsTo('/api/history').map(c => `${c.query.range}:${c.query.interval}`)).toContain('1d:5m')
})

test('stock.kalman: the Kalman analysis section renders for the symbol', async ({ page, api }) => {
  await open(page, '/terminal/stock/MSFT')
  await expect.poll(() => api.callsTo('/api/kalman').length).toBeGreaterThan(0)
  expect(api.callsTo('/api/kalman')[0]!.query.symbol).toBe('MSFT')
  await expect(page.getByRole('heading', { name: 'Kalman Analysis' })).toBeVisible()
  await expect(page.getByText('MSFT · Local-trend Kalman filter')).toBeVisible()
})

test('stock.unavailable: a failing quote shows the data-unavailable message', async ({ page, api }) => {
  api.failQuotes.add('BAD')
  await open(page, '/terminal/stock/BAD')
  await expect(page.getByText('Data Unavailable')).toBeVisible()
  await expect(page.getByText(/BAD is not a valid symbol/)).toBeVisible()
})
