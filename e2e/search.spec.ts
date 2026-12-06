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

test('search.keyboard: arrows move the highlighted result (wrapping), Enter opens it, Escape closes', async ({ page }) => {
  await open(page, '/terminal')
  const input = page.getByRole('banner').locator('input[type=text]')
  await input.fill('a')
  const options = page.locator('#search-results').getByRole('option')
  await expect(options.first()).toBeVisible()
  const count = await options.count()
  expect(count).toBeGreaterThan(2)
  await expect(input).not.toHaveAttribute('aria-activedescendant', /.+/)
  await input.press('ArrowDown')
  await expect(options.nth(0)).toHaveAttribute('aria-selected', 'true')
  await expect(input).toHaveAttribute('aria-activedescendant', (await options.nth(0).getAttribute('id'))!)
  await input.press('ArrowUp')
  await expect(options.nth(count - 1)).toHaveAttribute('aria-selected', 'true')
  await input.press('ArrowDown')
  await expect(options.nth(0)).toHaveAttribute('aria-selected', 'true')
  await input.press('ArrowDown')
  await expect(options.nth(1)).toHaveAttribute('aria-selected', 'true')
  await expect(input).toHaveAttribute('aria-activedescendant', (await options.nth(1).getAttribute('id'))!)
  await input.press('Enter')
  await expect(page).toHaveURL(/\/terminal\/stock\/AMZN$/)
})

test('search.keyboard-escape: Escape closes the results and Enter with no highlight picks the first result', async ({ page }) => {
  await open(page, '/terminal')
  const input = page.getByRole('banner').locator('input[type=text]')
  await input.fill('aa')
  await expect(page.getByRole('option', { name: /AAPL - Apple Inc\./ })).toBeVisible()
  await input.press('Escape')
  await expect(page.getByRole('listbox')).toBeHidden()
  await input.press('ArrowDown')
  await expect(page.getByRole('listbox')).toBeVisible()
  await input.press('Enter')
  await expect(page).toHaveURL(/\/terminal\/stock\/AAPL$/)
})
