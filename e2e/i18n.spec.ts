// Language switching (switcher, cookie, <html lang>) and a translation sweep of the key pages in es and pt.
// The sweep compares the page with the locale files instead of hardcoding wording, and uses data-testid selectors.
import { test, expect, open, settle } from './support/fixtures'
import { mockApi } from './support/mock'
import en from '../i18n/locales/en.ts'
import es from '../i18n/locales/es.ts'
import pt from '../i18n/locales/pt.ts'

const switcher = (page: import('@playwright/test').Page) => page.getByTestId('language-switcher').first()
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

const LOCALES = { es, pt } as const

test('i18n.page-sweep: landing, market, pricing and pipeline render translated text with the right <html lang>', async ({ page, baseURL }) => {
  for (const [code, messages] of Object.entries(LOCALES)) {
    await page.context().addCookies([{ name: 'kalmate-locale', value: code, url: baseURL! }])
    const checks: Array<[string, (p: typeof page) => Promise<void>]> = [
      ['/', async (p) => {
        await expect(p.getByTestId('landing-kicker')).toHaveText(messages.landing.kicker)
        // The title is one inline-block span per word, so compare without spaces.
        expect(((await p.getByTestId('landing-title').textContent()) ?? '').replace(/\s+/g, '')).toBe(messages.landing.title.replace(/\s+/g, ''))
      }],
      ['/terminal', async (p) => {
        await expect(p.getByTestId('page-main')).toHaveAttribute('aria-label', messages.layout.label.market)
      }],
      ['/terminal/pricing', async (p) => {
        await expect(p.getByTestId('pricing-title')).toHaveText(messages.pricing.title)
        await expect(p.getByTestId('upgrade')).toBeVisible()
      }],
      ['/terminal/pipeline', async (p) => {
        await expect(p.getByTestId('page-main')).toHaveAttribute('aria-label', messages.layout.label.pipeline)
        await expect(p.getByTestId('autorun')).toContainText(messages.editor.auto)
        await expect(p.getByTestId('run')).toContainText(messages.editor.run)
        await expect(p.getByTestId('clear-all')).toContainText(messages.editor.clearAll)
      }],
    ]
    for (const [path, assertPage] of checks) {
      await open(page, path)
      await expect(page.locator('html'), `${code} ${path}`).toHaveAttribute('lang', code)
      await assertPage(page)
      await expect(switcher(page)).toHaveValue(code)
    }
  }
  // The English copy is what the sweep must differ from.
  expect(en.landing.title).not.toBe(es.landing.title)
  expect(en.landing.title).not.toBe(pt.landing.title)
})

test('i18n.seo-locale: og:locale follows the language, the others are alternates, and there is no hreflang', async ({ page }) => {
  const og = { en: 'en_US', es: 'es_ES', pt: 'pt_BR' } as Record<string, string>
  await open(page, '/')
  for (const code of ['es', 'pt', 'en']) {
    await switcher(page).selectOption(code)
    await expect(page.locator('html')).toHaveAttribute('lang', code)
    await expect(page.locator('meta[property="og:locale"]')).toHaveAttribute('content', og[code]!)
    const alternates = await page.locator('meta[property="og:locale:alternate"]').evaluateAll(els => els.map(e => e.getAttribute('content')))
    expect(alternates.sort()).toEqual(Object.entries(og).filter(([c]) => c !== code).map(([, v]) => v).sort())
  }
  // no_prefix: every language shares one URL, so hreflang alternates would be misleading.
  await expect(page.locator('link[rel="alternate"][hreflang]')).toHaveCount(0)
})
