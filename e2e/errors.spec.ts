import { test, expect, open } from './support/fixtures'

test('error.404: an unknown URL shows the 404 page with a way back to the terminal', async ({ page }) => {
  const response = await page.goto('/this-page-does-not-exist')
  expect(response?.status()).toBe(404)
  await expect(page.getByText('404', { exact: true })).toBeVisible()
  await page.getByRole('link', { name: 'Back to Terminal' }).click()
  await expect(page).toHaveURL(/\/terminal$/)
  await open(page, '/terminal')
})
