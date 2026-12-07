// Language switching (switcher, cookie, <html lang>) and a translation sweep of the key pages in es.
// The sweep compares the page with the locale files instead of hardcoding wording, and uses data-testid selectors.
import { test, expect, open, settle } from './support/fixtures'
import { mockApi } from './support/mock'
import en from '../i18n/locales/en.ts'
import es from '../i18n/locales/es.ts'

const switcher = (page: import('@playwright/test').Page) => page.getByTestId('language-switcher')
const cookie = async (page: import('@playwright/test').Page) =>
  (await page.context().cookies()).find(c => c.name === 'kalmate-locale')?.value

test('i18n.switch-cookie: choosing a language sets <html lang>, stores the cookie and survives a reload', async ({ page }) => {
  await open(page, '/terminal')
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  for (const code of ['es', 'en']) {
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

test('i18n.detect-browser: a first visit with an unsupported browser locale (fr-FR) falls back to en', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, locale: 'fr-FR' })
  const page = await context.newPage()
  await mockApi(page)
  await open(page, '/terminal')
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  await context.close()
})

test('i18n.stale-cookie: a leftover kalmate-locale=pt cookie falls back to en', async ({ page, baseURL }) => {
  await page.context().addCookies([{ name: 'kalmate-locale', value: 'pt', url: baseURL! }])
  await open(page, '/terminal')
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  await expect(switcher(page)).toHaveValue('en')
  await expect(page.getByTestId('language-switcher').locator('option')).toHaveCount(2)
})

const LOCALES = { es } as const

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
        await expect(p.getByTestId('plan-free')).toBeVisible()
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
})

test('i18n.seo-locale: og:locale follows the language, the others are alternates, and there is no hreflang', async ({ page }) => {
  const og = { en: 'en_US', es: 'es_CL' } as Record<string, string>
  await open(page, '/')
  for (const code of ['es', 'en']) {
    await switcher(page).selectOption(code)
    await expect(page.locator('html')).toHaveAttribute('lang', code)
    await expect(page.locator('meta[property="og:locale"]')).toHaveAttribute('content', og[code]!)
    const alternates = await page.locator('meta[property="og:locale:alternate"]').evaluateAll(els => els.map(e => e.getAttribute('content')))
    expect(alternates.sort()).toEqual(Object.entries(og).filter(([c]) => c !== code).map(([, v]) => v).sort())
  }
  // no_prefix: every language shares one URL, so hreflang alternates would be misleading.
  await expect(page.locator('link[rel="alternate"][hreflang]')).toHaveCount(0)
})

// ---- English must not show through in es ------------------------------------------------------------

function flatten(obj: any, prefix = ''): Record<string, string> {
  const out: Record<string, string> = {}
  for (const [k, v] of Object.entries(obj ?? {})) {
    const key = prefix ? `${prefix}.${k}` : k
    if (v && typeof v === 'object') Object.assign(out, flatten(v, key))
    else out[key] = String(v)
  }
  return out
}
const EN = flatten(en)

/** English phrases (two or more words, no placeholders) whose es text differs: if one shows up, a string was not translated. */
function englishPhrases(code: 'es'): string[] {
  const L = flatten(LOCALES[code])
  return Object.entries(EN)
    .filter(([k, v]) => v !== L[k] && !/[{}@|<>]/.test(v) && /^[\x20-\x7e]+$/.test(v) && v.trim().split(/\s+/).length >= 2 && v.length >= 12)
    .map(([, v]) => v.trim().toLowerCase())
}

/** Phrases that were English leaks once; kept even if the locale key later changes. */
const KNOWN_LEAKS = [
  'price feed', 'price series', 'candle chart', 'keyboard shortcuts', 'back to terminal', 'something went wrong',
  'donate with buda', 'invest with fintual', 'above reference', 'below reference', 'not enough history', 'beat "no change"',
  'no edge over', 'failed to fetch', 'alert triggered',
]

const SWEEP_PAGES = [
  '/', '/about', '/contact', '/terms', '/privacy', '/disclaimer', '/blog',
  '/blog/what-is-a-financial-terminal', '/blog/understanding-market-indicators', '/blog/build-diversified-portfolio',
  '/blog/first-pipeline-tutorial', '/blog/advanced-pipeline-mean-reversion', '/blog/pipeline-nodes-reference',
  '/terminal', '/terminal/portfolio', '/terminal/alerts', '/terminal/screener', '/terminal/pricing',
  '/terminal/pipeline', '/terminal/stock/AAPL', '/this-page-does-not-exist',
]

const toRe = (m: string) => new RegExp('^' + m.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\\\{\w+\\\}/g, '.+') + '$')

type P = import('@playwright/test').Page
async function visibleText(page: P) {
  // innerText applies text-transform, so compare in lower case.
  return ((await page.locator('body').innerText()) + '\n' + (await page.title())).toLowerCase()
}

async function expectNoEnglish(page: P, code: 'es', where: string) {
  const phrases = [...englishPhrases(code), ...KNOWN_LEAKS]
  const text = await visibleText(page)
  expect(phrases.filter(p => text.includes(p)), `${code} ${where}`).toEqual([])
}

test('i18n.no-english: no known English wording shows on any page in es', async ({ page, baseURL }) => {
  test.setTimeout(300_000)
  for (const code of ['es'] as const) {
    await page.context().addCookies([{ name: 'kalmate-locale', value: code, url: baseURL! }])
    for (const path of SWEEP_PAGES) {
      await page.goto(path)
      await settle(page)
      await expectNoEnglish(page, code, path)
    }
    // The shortcuts help is built outside the Vue tree.
    await open(page, '/terminal')
    await page.keyboard.press('?')
    await expect(page.locator('#kb-help-overlay')).toContainText(LOCALES[code].common.shortcuts.title)
    await expectNoEnglish(page, code, 'keyboard overlay')
  }
})

test('i18n.forecast-verdict: a run forecast node shows its verdict translated and numbers in the language\'s format', async ({ page, api, baseURL }) => {
  // Pro is set locally, so this runs signed out: a signed-in account's stored (free) plan would win.
  api.user = null
  await page.addInitScript(() => { try { localStorage.setItem('kalmate-plan', 'pro'); localStorage.removeItem('kalmate-pipeline') } catch { /* ignore */ } })
  for (const code of ['es'] as const) {
    await page.context().addCookies([{ name: 'kalmate-locale', value: code, url: baseURL! }])
    await open(page, '/terminal/pipeline')
    await page.getByTestId('template-forecast').click()
    const verdict = page.locator('.vue-flow__node[data-id^="forecastNode-"]').getByTestId('node-extra').first()
    await expect(verdict).toBeVisible()
    const messages = LOCALES[code].node.verdict
    const text = (await verdict.textContent()) ?? ''
    // One of the three verdicts, in the active language; the "beat" one carries its numbers.
    const patterns = [messages.shortHistory, messages.noEdge, messages.beat].map(toRe)
    expect(patterns.some(re => re.test(text)), `${code}: "${text}"`).toBe(true)
    await expectNoEnglish(page, code, 'pipeline with a forecast node')
  }
})
