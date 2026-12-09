// Plain-language "what is this / how to read it" hints (components/help/HelpHint.vue).
import { test, expect, open } from './support/fixtures'

test('help.stock: the quote, Kalman and fundamentals hints open and explain the terms', async ({ page }) => {
  await open(page, '/terminal/stock/AAPL')
  for (const id of ['quote', 'kalman', 'fundamentals']) {
    const hint = page.getByTestId(`help-${id}`)
    await expect(hint).toBeVisible()
    await hint.locator('summary').click()
    await expect(hint).toHaveAttribute('open', '')
    await expect(hint.getByText('not investment advice')).toBeVisible()
  }
  await expect(page.getByTestId('help-quote').getByText('Market capitalization')).toBeVisible()
  await expect(page.getByTestId('help-kalman').getByText('95% band', { exact: true })).toBeVisible()
})

test('help.pages: portfolio and alerts explain what the page is for', async ({ page }) => {
  await open(page, '/terminal/portfolio')
  await page.getByTestId('help-portfolio').locator('summary').click()
  await expect(page.getByText('it is a tracker only')).toBeVisible()
  await open(page, '/terminal/alerts')
  await page.getByTestId('help-alerts').locator('summary').click()
  await expect(page.getByText('not signals to trade')).toBeVisible()
})

test('help.mobile: an opened hint fits a phone screen without horizontal scroll', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 })
  await open(page, '/terminal/stock/AAPL')
  await page.getByTestId('help-kalman').locator('summary').click()
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  expect(overflow).toBeLessThanOrEqual(0)
})

test('help.blog-link: a hint with a matching guide links to that blog post', async ({ page }) => {
  await open(page, '/terminal/stock/AAPL')
  const hint = page.getByTestId('help-kalman')
  await hint.locator('summary').click()
  await hint.getByTestId('help-kalman-post').click()
  await expect(page).toHaveURL(/\/blog\/understanding-market-indicators$/)
})
