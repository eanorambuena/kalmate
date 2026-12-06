import { test, expect, open } from './support/fixtures'

test('search.pick-result: typing in the header search lists matches and picking one opens the stock', async ({ page, api }) => {
  await open(page, '/terminal')
  await page.getByRole('banner').locator('input[type=text]').fill('aa')
  const option = page.getByRole('option', { name: /AAPL - Apple Inc\./ })
  await expect(option).toBeVisible()
  expect(api.callsTo('/api/search')[0]!.query.q).toBe('aa')
  await option.click()
  await expect(page).toHaveURL(/\/terminal\/stock\/AAPL$/)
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
  // The auto page-error check fails this test on any uncaught error; the results close after the blur delay.
  await input.blur()
  await expect(input).not.toBeFocused()
  await expect(page.getByRole('listbox')).toBeHidden()
})
