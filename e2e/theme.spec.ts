import { test, expect, open } from './support/fixtures'

const background = (page: import('@playwright/test').Page) => page.evaluate(() => getComputedStyle(document.body).backgroundColor)
const NIGHT = 'rgb(12, 36, 38)'
const DAY = 'rgb(252, 239, 235)'

test('theme.toggle: the button switches between night and day and the choice survives a reload', async ({ page }) => {
  await open(page, '/terminal')
  await expect.poll(() => background(page)).toBe(NIGHT)
  await page.getByRole('button', { name: 'Switch to day' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'day')
  await expect.poll(() => background(page)).toBe(DAY)
  await open(page, '/blog')
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'day')
  await expect.poll(() => background(page)).toBe(DAY)
  await page.getByRole('button', { name: 'Switch to night' }).click()
  await expect.poll(() => background(page)).toBe(NIGHT)
})

test('theme.system: without a choice the page follows the system setting', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' })
  await open(page, '/terminal')
  await expect.poll(() => background(page)).toBe(DAY)
  await expect(page.getByRole('button', { name: 'Switch to night' })).toBeVisible()
})
