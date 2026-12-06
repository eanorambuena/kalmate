import { test, expect, open, settle } from './support/fixtures'
import es from '../i18n/locales/es.ts'
import pt from '../i18n/locales/pt.ts'

const LOCALES = { es, pt } as const

test('error.404: an unknown URL shows the 404 page with a way back to the terminal', async ({ page }) => {
  const response = await page.goto('/this-page-does-not-exist')
  expect(response?.status()).toBe(404)
  await expect(page.getByText('404', { exact: true })).toBeVisible()
  await page.getByRole('link', { name: 'Back to Terminal' }).click()
  await expect(page).toHaveURL(/\/terminal$/)
  await open(page, '/terminal')
})

test('error.404-locale: the 404 page is translated and sets <html lang> and the title', async ({ page, baseURL }) => {
  for (const [code, messages] of Object.entries(LOCALES)) {
    await page.context().addCookies([{ name: 'kalmate-locale', value: code, url: baseURL! }])
    const response = await page.goto('/this-page-does-not-exist')
    expect(response?.status()).toBe(404)
    await settle(page)
    await expect(page.locator('html')).toHaveAttribute('lang', code)
    await expect(page).toHaveTitle(messages.common.notFoundTitle)
    await expect(page.getByTestId('error-message')).toHaveText(messages.common.notFound)
  }
})
