import { test, expect, open } from './support/fixtures'

test('stock.quote-chart: quote details and the candlestick chart render', async ({ page }) => {
  await open(page, '/terminal/stock/AAPL')
  await expect(page.getByRole('heading', { level: 1, name: 'AAPL' })).toBeVisible()
  await expect(page.getByText('AAPL Test Corp')).toBeVisible()
  await expect(page.getByText('Prev Close:')).toBeVisible()
  await expect(page.getByText('$2.50T')).toBeVisible()
  await expect(page.locator('canvas').first()).toBeVisible()
})

test('stock.range: switching the range refetches history with the matching interval', async ({ page, api }) => {
  await open(page, '/terminal/stock/AAPL')
  await expect(page.getByRole('button', { name: '1M (1 month)' })).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: '1D (1 day)' }).click()
  await expect(page.getByRole('button', { name: '1D (1 day)' })).toHaveAttribute('aria-pressed', 'true')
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
  await expect(page.getByText('Data unavailable')).toBeVisible()
  await expect(page.getByText(/BAD is not a valid symbol/)).toBeVisible()
})

test('stock.invalid-symbol: a malformed symbol shows the unavailable message without calling the API', async ({ page, api }) => {
  const failed: string[] = []
  page.on('response', r => { if (r.status() >= 400) failed.push(`${r.status()} ${r.url()}`) })
  await open(page, '/terminal/stock/%3Cx%3E')
  await expect(page.getByText('Data unavailable')).toBeVisible()
  expect(api.callsTo('/api/quote')).toHaveLength(0)
  expect(api.callsTo('/api/history')).toHaveLength(0)
  expect(api.callsTo('/api/fundamentals')).toHaveLength(0)
  expect(failed).toEqual([])
})

test('stock.fundamentals: the SEC metrics panel and the symbol news feed render for the stock', async ({ page, api }) => {
  await open(page, '/terminal/stock/AAPL')
  const panel = page.getByRole('region', { name: 'Fundamental metrics from SEC filings' })
  await expect(panel).toBeVisible()
  expect(api.callsTo('/api/fundamentals')[0]!.query.symbol).toBe('AAPL')
  await expect(panel.getByText('EPS (diluted)')).toBeVisible()
  await expect(panel.getByText('$6.42', { exact: true })).toBeVisible()
  await expect(panel.getByText('$97.00B', { exact: true })).toBeVisible()
  await expect.poll(() => api.callsTo('/api/news').map(c => c.query.symbol)).toContain('AAPL')
  await expect(page.getByText('News for AAPL')).toBeVisible()
  await expect(page.getByText('Markets close higher on test earnings')).toBeVisible()
})

test('stock.fundamentals-missing: a 404 from fundamentals hides the panel without an error', async ({ page, api }) => {
  api.failFundamentals = true
  await open(page, '/terminal/stock/AAPL')
  await expect(page.getByText('Prev Close:')).toBeVisible()
  await expect.poll(() => api.callsTo('/api/fundamentals').length).toBeGreaterThan(0)
  await expect(page.getByRole('region', { name: 'Fundamental metrics from SEC filings' })).toHaveCount(0)
})

test('stock.currency: a Santiago listing shows its price in CLP', async ({ page }) => {
  await open(page, '/terminal/stock/SQM-B.SN')
  await expect(page.getByRole('heading', { level: 1, name: 'SQM-B.SN' })).toBeVisible()
  await expect(page.getByText(/Prices in CLP/)).toBeVisible()
  await expect(page.getByText(/CLP [\d,]+/).first()).toBeVisible()
})

test('stock.kalman-pipeline: the Kalman panel explains itself in plain words and links to the pipeline editor', async ({ page }) => {
  await open(page, '/terminal/stock/AAPL')
  await expect(page.getByTestId('kalman-plain')).toContainText('underlying trend')
  await page.getByTestId('kalman-open-pipeline').click()
  await expect(page).toHaveURL(/\/terminal\/pipeline$/)
})

test('stock.kalman-short-history: a 422 from the Kalman API shows the not-enough-data message', async ({ page }) => {
  await page.route('**/api/kalman**', route => route.fulfill({
    status: 422,
    contentType: 'application/json',
    body: JSON.stringify({ statusCode: 422, statusMessage: 'Not enough historical data', data: { code: 'notEnoughData' } }),
  }))
  await open(page, '/terminal/stock/AAPL')
  await expect(page.getByRole('alert').filter({ hasText: 'Kalman Analysis' })).toContainText('Not enough historical data')
})
