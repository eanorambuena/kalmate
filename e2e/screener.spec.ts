import { test, expect, open, settle } from './support/fixtures'

test('screener.initial: opening the screener runs the default query and lists results', async ({ page, api }) => {
  await open(page, '/terminal/screener')
  await expect(page.getByRole('link', { name: 'NVDA' })).toBeVisible()
  expect(api.callsTo('/api/screener')[0]!.query).toMatchObject({ q: 'technology stocks', sortBy: 'regularMarketChange', sortDir: 'desc' })
  expect(api.callsTo('/api/screener')).toHaveLength(1)
})

test('screener.presets: a preset button re-runs the screen with its query and sort', async ({ page, api }) => {
  await open(page, '/terminal/screener')
  await page.getByRole('button', { name: 'Top losers' }).click()
  await expect.poll(() => api.callsTo('/api/screener').length).toBe(2)
  expect(api.callsTo('/api/screener')[1]!.query).toMatchObject({ q: 'stock market', sortBy: 'regularMarketChangePercent', sortDir: 'asc' })
  await expect(page.locator('#scr-query')).toHaveValue('stock market')
  await expect(page.getByRole('button', { name: 'Top losers' })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('button', { name: 'Top gainers' })).toHaveAttribute('aria-pressed', 'false')
})

test('screener.filters: custom price range, sort and order are sent when pressing SCREEN', async ({ page, api }) => {
  await open(page, '/terminal/screener')
  await page.locator('#scr-query').fill('banks')
  await page.locator('#scr-min').fill('10')
  await page.locator('#scr-max').fill('250')
  await page.locator('#scr-sort').selectOption('regularMarketPrice')
  await page.locator('#scr-dir').selectOption('asc')
  await page.getByRole('button', { name: 'Screen', exact: true }).click()
  await expect.poll(() => api.callsTo('/api/screener').length).toBe(2)
  expect(api.callsTo('/api/screener')[1]!.query).toMatchObject({
    q: 'banks', minPrice: '10', maxPrice: '250', sortBy: 'regularMarketPrice', sortDir: 'asc',
  })
})

test('screener.url: filters live in the URL and survive a reload', async ({ page, api }) => {
  await open(page, '/terminal/screener?q=banks&min=10&max=250&sort=marketCap&dir=asc')
  await expect(page.getByRole('link', { name: 'NVDA' })).toBeVisible()
  expect(api.callsTo('/api/screener').at(-1)!.query).toMatchObject({
    q: 'banks', minPrice: '10', maxPrice: '250', sortBy: 'marketCap', sortDir: 'asc',
  })
  await expect(page.locator('#scr-min')).toHaveValue('10')
  await expect(page.getByRole('button', { name: /Search: banks/ })).toBeVisible()

  await page.locator('#scr-query').fill('chips')
  await page.locator('#scr-query').press('Enter')
  await expect(page).toHaveURL(/[?&]q=chips/)

  await page.reload()
  await settle(page)
  await expect(page.locator('#scr-query')).toHaveValue('chips')
  expect(api.callsTo('/api/screener').at(-1)!.query).toMatchObject({ q: 'chips', minPrice: '10' })
})

test('screener.url-reset: removing a chip and resetting clear the filter from the URL', async ({ page }) => {
  await open(page, '/terminal/screener?q=banks&min=10')
  await page.getByRole('button', { name: 'Remove filter: Min price: 10' }).click()
  await expect(page).not.toHaveURL(/min=/)
  await expect(page.locator('#scr-min')).toHaveValue('')
  await page.getByRole('button', { name: 'Reset filters' }).first().click()
  await expect(page).toHaveURL(/\/terminal\/screener$/)
  await expect(page.locator('#scr-query')).toHaveValue('technology stocks')
})

test('screener.sort: clicking a column header sorts the request and sets aria-sort', async ({ page, api }) => {
  await open(page, '/terminal/screener')
  const price = page.getByRole('columnheader', { name: 'Price' })
  await expect(price).toHaveAttribute('aria-sort', 'none')
  await price.getByRole('button').click()
  await expect(price).toHaveAttribute('aria-sort', 'descending')
  expect(api.callsTo('/api/screener').at(-1)!.query).toMatchObject({ sortBy: 'regularMarketPrice', sortDir: 'desc' })
  await price.getByRole('button').click()
  await expect(price).toHaveAttribute('aria-sort', 'ascending')
  expect(api.callsTo('/api/screener').at(-1)!.query).toMatchObject({ sortBy: 'regularMarketPrice', sortDir: 'asc' })
  await expect(page.getByRole('columnheader', { name: 'Change vs. last close', exact: true })).toHaveAttribute('aria-sort', 'none')
})

test('screener.empty: no matches shows the empty state with a hint and a reset action', async ({ page }) => {
  await page.route('**/api/screener**', route => route.fulfill({ json: [] }))
  await open(page, '/terminal/screener?q=nothing-matches')
  await expect(page.getByText('No stocks match these filters.')).toBeVisible()
  await expect(page.getByText('Try a wider price range')).toBeVisible()
  await expect(page.getByRole('table')).toHaveCount(0)
  await page.unroute('**/api/screener**')
  await page.getByRole('button', { name: 'Reset filters' }).last().click()
  await expect(page.getByRole('link', { name: 'NVDA' })).toBeVisible()
})

test('screener.open-stock: a result row links to its stock page', async ({ page }) => {
  await open(page, '/terminal/screener')
  await page.getByRole('link', { name: 'MSFT' }).click()
  await expect(page).toHaveURL(/\/terminal\/stock\/MSFT$/)
})

test('screener.mobile: on a phone each stock is a two-line row that fits the screen, and the filters open on demand', async ({ page, api }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await open(page, '/terminal/screener')
  const row = page.getByRole('row', { name: /NVDA/ })
  await expect(row).toBeVisible()
  await expect(row).toContainText('%')
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  expect(overflow).toBeLessThanOrEqual(0)
  await expect(page.locator('#scr-max')).toBeHidden()
  await page.getByTestId('screener-filters-toggle').click()
  await page.locator('#scr-max').fill('250')
  await expect.poll(() => api.callsTo('/api/screener').at(-1)!.query.maxPrice).toBe('250')
})

test('screener.clear: clearing the search box stays empty and the URL keeps the empty query', async ({ page, api }) => {
  await open(page, '/terminal/screener')
  await expect(page.getByRole('link', { name: 'NVDA' })).toBeVisible()
  // A real keystroke: fill('') does not dispatch the input event that the form listens to.
  await page.locator('#scr-query').press('ControlOrMeta+A')
  await page.keyboard.press('Backspace')
  await expect.poll(() => api.callsTo('/api/screener').length).toBe(2)
  await expect(page.locator('#scr-query')).toHaveValue('')
  await expect(page).toHaveURL(/[?&]q=(&|$)/)
  expect(api.callsTo('/api/screener').at(-1)!.query.q).toBeUndefined()
})

test('screener.whitespace: a trailing space is kept in the input and does not trigger a new request', async ({ page, api }) => {
  await open(page, '/terminal/screener')
  await page.locator('#scr-query').fill('banks')
  await expect.poll(() => api.callsTo('/api/screener').length).toBe(2)
  await page.locator('#scr-query').fill('banks ')
  await page.waitForTimeout(600)
  await expect(page.locator('#scr-query')).toHaveValue('banks ')
  expect(api.callsTo('/api/screener')).toHaveLength(2)
})
