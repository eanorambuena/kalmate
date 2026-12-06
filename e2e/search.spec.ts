import { test, expect, open } from './support/fixtures'

const SEARCH_BLUR_ERROR = '_ctx.setTimeout is not a function'

test.describe('with the known SearchBar blur error tolerated', () => {
  // Picking a result blurs the input, which hits the bug pinned by search.blur-error below.
  test.use({ ignoredPageErrors: [SEARCH_BLUR_ERROR] })

  test('search.pick-result: typing in the header search lists matches and picking one opens the stock', async ({ page, api }) => {
    await open(page, '/terminal')
    await page.getByRole('banner').locator('input[type=text]').fill('aa')
    const option = page.getByRole('option', { name: /AAPL - Apple Inc\./ })
    await expect(option).toBeVisible()
    expect(api.callsTo('/api/search')[0]!.query.q).toBe('aa')
    await option.click()
    await expect(page).toHaveURL(/\/terminal\/stock\/AAPL$/)
  })
})

test('search.no-results: an unknown query shows the empty message', async ({ page }) => {
  await open(page, '/terminal')
  await page.getByRole('banner').locator('input[type=text]').fill('zzzz')
  await expect(page.getByText('No results for "zzzz"')).toBeVisible()
})

test('search.blur-error: leaving the search box raises no uncaught error', async ({ page }) => {
  await open(page, '/terminal')
  const input = page.getByRole('banner').locator('input[type=text]')
  await input.fill('aa')
  // Known bug in components/SearchBar.vue: @blur calls setTimeout from the template, so Vue throws
  // "_ctx.setTimeout is not a function". The auto page-error check fails this test until it is fixed.
  // Drop this line (and the tolerance above) with the fix.
  test.fail(true, 'SearchBar blur handler throws _ctx.setTimeout is not a function')
  await input.blur()
  await expect(input).not.toBeFocused()
})
