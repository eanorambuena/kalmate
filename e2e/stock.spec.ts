import { test, expect, open } from './support/fixtures'
import { mockApi } from './support/mock'

test('stock.quote-chart: quote details and the candlestick chart render', async ({ page }) => {
  await open(page, '/terminal/stock/AAPL')
  await expect(page.getByRole('heading', { level: 1, name: 'AAPL' })).toBeVisible()
  await expect(page.getByText('AAPL Test Corp')).toBeVisible()
  await expect(page.getByText('Prev Close', { exact: true }).first()).toBeVisible()
  await expect(page.getByText('$2.50T')).toBeVisible()
  await expect(page.locator('canvas').first()).toBeVisible()
})

test('stock.range: switching the range refetches history with the matching interval', async ({ page, api }) => {
  await open(page, '/terminal/stock/AAPL')
  const ranges = page.getByRole('group', { name: 'Chart time range' })
  await expect(ranges.getByRole('button', { name: '1M (1 month)' })).toHaveAttribute('aria-pressed', 'true')
  await ranges.getByRole('button', { name: '1D (1 day)' }).click()
  await expect(ranges.getByRole('button', { name: '1D (1 day)' })).toHaveAttribute('aria-pressed', 'true')
  await expect.poll(() => api.callsTo('/api/history').map(c => `${c.query.range}:${c.query.interval}`)).toContain('1d:5m')
})

test('stock.kalman: the Kalman analysis section renders for the symbol', async ({ page, api }) => {
  await open(page, '/terminal/stock/MSFT')
  await expect.poll(() => api.callsTo('/api/kalman').length).toBeGreaterThan(0)
  expect(api.callsTo('/api/kalman')[0]!.query.symbol).toBe('MSFT')
  await expect(page.getByRole('heading', { name: 'Kalman Analysis' })).toBeVisible()
  await expect(page.getByText('MSFT · Local-trend Kalman filter')).toBeVisible()
  // One sentence sums it up, next to the mountain and the scale of today's move.
  await expect(page.getByTestId('kalman-statement')).toHaveText(/^It is \d+\.\d% (above|below) its trend and .+\.$/)
  await expect(page.getByRole('group', { name: /^MSFT: price, Kalman trend/ })).toBeVisible()
  await expect(page.getByTestId('tremor-scale')).toHaveAttribute('aria-label', /times the usual, (Quiet|Normal|Lively|Strong)$/)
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
  await expect(page.getByText('Prev Close', { exact: true }).first()).toBeVisible()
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

test('stock.chart-legend: the chart legend, text summary and keyboard stepping show values in the quote currency', async ({ page }) => {
  await open(page, '/terminal/stock/SQM-B.SN')
  const legend = page.getByTestId('stock-chart-legend')
  // At rest the legend describes the latest bar, in CLP without decimals, with its change vs the previous close.
  await expect(legend).toContainText(/C\s*CLP \d{3}(?![\d.,])/)
  await expect(legend).toContainText('Vol')
  await expect(page.getByTestId('stock-chart-change')).toContainText(/[▲▼■] [+-]?CLP \d+ \([+-]?\d+\.\d{2}%\)/)
  await expect(page.getByTestId('stock-chart-summary')).toContainText(/^From .+ to .+: first CLP \d+, last CLP \d+, high CLP \d+, low CLP \d+, change/)
  const canvas = page.getByTestId('stock-chart-canvas')
  await expect(canvas).toHaveAttribute('aria-roledescription', 'chart')
  await canvas.focus()
  await page.keyboard.press('Home')
  const live = page.getByTestId('stock-chart-live')
  await expect(live).toContainText(/^[A-Z][a-z]{2} \d+, \d{4}: O CLP \d+, H CLP \d+/)
  const first = await live.innerText()
  await page.keyboard.press('ArrowRight')
  await expect(live).not.toHaveText(first)
  await expect(live).toContainText('Chg')
  await page.getByRole('button', { name: 'Zoom in' }).click()
  await page.getByTestId('stock-chart-reset').click()
  await expect(canvas.locator('canvas').first()).toBeVisible()
})

test('stock.chart-touch: on a phone a vertical swipe over the charts scrolls the page instead of the chart', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 375, height: 700 }, hasTouch: true, isMobile: true, locale: 'en-US', timezoneId: 'UTC' })
  const page = await ctx.newPage()
  await mockApi(page)
  await open(page, '/terminal/stock/AAPL')
  const cdp = await ctx.newCDPSession(page)
  async function swipeUp(testId: string) {
    const el = page.getByTestId(testId)
    await el.scrollIntoViewIfNeeded()
    const b = (await el.boundingBox())!
    const x = b.x + b.width / 2
    const y = b.y + b.height / 2
    const before = await page.evaluate(() => window.scrollY)
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] })
    for (let i = 1; i <= 10; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y - i * 15 }] })
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(before + 50)
  }
  await swipeUp('stock-chart-canvas')
  await page.evaluate(() => window.scrollTo(0, 0))
  await swipeUp('mountain')
  // Charts are shorter on phones so the page around them stays reachable.
  expect((await page.getByTestId('stock-chart-canvas').boundingBox())!.height).toBeLessThanOrEqual(300)
  await ctx.close()
})

test('stock.mountain-days: the horizon buttons and the arrow keys walk the mountain day by day', async ({ page }) => {
  await open(page, '/terminal/stock/SQM-B.SN')
  await page.getByTestId('horizon-6mo').click()
  await expect(page.getByTestId('horizon-6mo')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByTestId('mountain-day')).toHaveCount(0)
  await page.getByTestId('mountain').focus()
  await page.keyboard.press('ArrowLeft')
  const day = page.getByTestId('mountain-day')
  await expect(day).toContainText(/^[A-Z][a-z]{2} \d+, \d{4} CLP \d+ [+-]?\d+\.\d{2}%$/)
  const first = await day.innerText()
  await page.keyboard.press('ArrowLeft')
  await expect(day).not.toHaveText(first)
  await page.keyboard.press('Escape')
  await expect(day).toHaveCount(0)
})
