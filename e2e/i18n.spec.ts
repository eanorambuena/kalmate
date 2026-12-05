// Language switching only: the switcher, the cookie and <html lang>. Page-by-page translation sweeps
// (text of every page in es/pt) belong to the i18n PR F and are intentionally not covered here.
import { test, expect, open, settle } from './support/fixtures'
import { mockApi } from './support/mock'

const switcher = (page: import('@playwright/test').Page) => page.getByRole('banner').locator('select')
const cookie = async (page: import('@playwright/test').Page) =>
  (await page.context().cookies()).find(c => c.name === 'kalmate-locale')?.value

test('i18n.switch-cookie: choosing a language sets <html lang>, stores the cookie and survives a reload', async ({ page }) => {
  await open(page, '/terminal')
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  for (const code of ['es', 'pt', 'en']) {
    await switcher(page).selectOption(code)
    await expect(page.locator('html')).toHaveAttribute('lang', code)
    await expect.poll(() => cookie(page)).toBe(code)
    await page.reload()
    await settle(page)
    await expect(page.locator('html')).toHaveAttribute('lang', code)
  }
})

test('i18n.switcher-reload-value: after a reload the switcher shows the active language', async ({ page }) => {
  await open(page, '/terminal')
  await switcher(page).selectOption('es')
  await expect(page.locator('html')).toHaveAttribute('lang', 'es')
  await page.reload()
  await settle(page)
  await expect(page.locator('html')).toHaveAttribute('lang', 'es')
  // Known bug in components/LanguageSwitcher.vue: after a server-rendered reload the <select> falls back to
  // the first option (EN) while the page is already Spanish. Drop this line when fixed.
  test.fail(true, 'language switcher shows EN after reload while the site is in es')
  await expect(switcher(page)).toHaveValue('es')
})

test('i18n.detect-browser: a first visit with a Portuguese browser starts in pt', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, locale: 'pt-BR' })
  const page = await context.newPage()
  await mockApi(page)
  await open(page, '/terminal')
  await expect(page.locator('html')).toHaveAttribute('lang', 'pt')
  await context.close()
})
