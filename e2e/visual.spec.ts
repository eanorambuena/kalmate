// Visual regression: one screenshot per screen x viewport (desktop 1280, phone 390). Baselines are Linux
// Chromium images in e2e/__screenshots__. Update them on purpose with `pnpm test:visual:update`.
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import type { Page } from '@playwright/test'
import { test, expect, open } from './support/fixtures'
import type { MockApi } from './support/mock'

const STYLE = path.join(path.dirname(fileURLToPath(import.meta.url)), 'support', 'visual.css')
const NOW = '2026-12-04T12:00:00Z'

const DESKTOP = { width: 1280, height: 800 }
const PHONE = { width: 390, height: 844 }

test.beforeEach(async ({ page }) => {
  // Frozen wall clock: relative times ("2h ago") and "Updated ..." labels never change between runs.
  await page.clock.setFixedTime(new Date(NOW))
})

/** Time-dependent or live regions are painted over so they cannot cause diffs. */
function masks(page: Page) {
  return [
    page.locator('[role="status"]'),
    page.locator('time'),
  ]
}

async function snap(page: Page, name: string) {
  await page.evaluate(() => document.fonts.ready)
  // The app serves its own fonts, so a baseline never depends on what the machine has installed.
  await expect.poll(() => page.evaluate(() => document.fonts.check('12px "Red Hat Text"'))).toBe(true)
  await expect(page).toHaveScreenshot(`${name}.png`, {
    stylePath: STYLE,
    mask: masks(page),
    // Masked regions are painted flat dark grey instead of Playwright's default magenta.
    maskColor: '#2a2a2a',
    maxDiffPixelRatio: 0.01,
    animations: 'disabled',
    caret: 'hide',
  })
}

async function settleChart(page: Page) {
  await expect(page.locator('canvas').first()).toBeVisible()
}

/** Resolves once the element's bounding box stops changing between two polls (animations and fit-view done). */
async function stable(page: Page, selector: string) {
  let last = ''
  await expect.poll(async () => {
    const now = await page.locator(selector).first().evaluate(el => JSON.stringify(el.getBoundingClientRect()))
    const same = now === last
    last = now
    return same
  }, { intervals: [100, 200, 300] }).toBe(true)
}

async function pipelineWithTemplate(page: Page) {
  await open(page, '/terminal/pipeline')
  await page.getByTestId('template-price-and-trend').click()
  await expect(page.locator('.vue-flow__node')).toHaveCount(4)
  await expect(page.locator('.vue-flow__node[data-id^="chartOutput-"] canvas').first()).toBeVisible()
  await stable(page, '.vue-flow__viewport')
  await stable(page, '.vue-flow__node[data-id^="chartOutput-"]')
}

/** Pricing for a signed-out visitor, or a signed-in account on `plan` (the mocked /api/auth/me answers). */
async function pricingAs(page: Page, api: MockApi, plan: 'free' | 'pro' | null) {
  api.user = plan ? { username: 'e2e-user', plan } : null
  await open(page, '/terminal/pricing')
  await expect(page.getByTestId('pricing-title')).toBeVisible()
  await expect(page.getByTestId('pricing-loading')).toHaveCount(0)
}

async function proModal(page: Page) {
  await open(page, '/terminal/pipeline')
  await page.getByTestId('node-forecastNode').dispatchEvent('click')
  await expect(page.getByTestId('pro-modal')).toBeVisible()
}

test.describe('desktop 1280', () => {
  test.use({ viewport: DESKTOP })

  test('visual.landing.desktop: landing page', async ({ page }) => {
    await open(page, '/')
    await snap(page, 'landing-desktop')
  })

  test('visual.market.desktop: market overview', async ({ page }) => {
    await open(page, '/terminal')
    await expect(page.getByText('Markets close higher on test earnings')).toBeVisible()
    await snap(page, 'market-desktop')
  })

  test('visual.stock.desktop: stock page', async ({ page }) => {
    await open(page, '/terminal/stock/AAPL')
    await settleChart(page)
    await snap(page, 'stock-desktop')
  })

  test('visual.screener.desktop: screener', async ({ page }) => {
    await open(page, '/terminal/screener')
    await expect(page.getByRole('link', { name: 'NVDA' })).toBeVisible()
    await snap(page, 'screener-desktop')
  })

  test('visual.pipeline.desktop: pipeline editor with a template and its chart', async ({ page }) => {
    await pipelineWithTemplate(page)
    await snap(page, 'pipeline-desktop')
  })

  test('visual.pricing-signed-out.desktop: pricing signed out', async ({ page, api }) => {
    await pricingAs(page, api, null)
    await expect(page.getByTestId('get-pro-signin')).toBeVisible()
    await snap(page, 'pricing-signed-out-desktop')
  })

  test('visual.pricing-free.desktop: pricing signed in on Free', async ({ page, api }) => {
    await pricingAs(page, api, 'free')
    await expect(page.getByTestId('pay-flow')).toBeVisible()
    await snap(page, 'pricing-free-desktop')
  })

  test('visual.pricing-pro.desktop: pricing signed in on Pro', async ({ page, api }) => {
    await pricingAs(page, api, 'pro')
    await expect(page.getByTestId('pro-badge')).toBeVisible()
    await snap(page, 'pricing-pro-desktop')
  })

  test('visual.pro-modal.desktop: Pro modal opened from a locked node', async ({ page }) => {
    await proModal(page)
    await snap(page, 'pro-modal-desktop')
  })
})

test.describe('phone 390', () => {
  test.use({ viewport: PHONE })

  test('visual.landing.mobile: landing page', async ({ page }) => {
    await open(page, '/')
    await snap(page, 'landing-mobile')
  })

  test('visual.market.mobile: market overview', async ({ page }) => {
    await open(page, '/terminal')
    await expect(page.getByText('Markets close higher on test earnings')).toBeVisible()
    await snap(page, 'market-mobile')
  })

  test('visual.stock.mobile: stock page', async ({ page }) => {
    await open(page, '/terminal/stock/AAPL')
    await settleChart(page)
    await snap(page, 'stock-mobile')
  })

  test('visual.screener.mobile: screener', async ({ page }) => {
    await open(page, '/terminal/screener')
    await expect(page.getByRole('link', { name: 'NVDA' })).toBeVisible()
    await snap(page, 'screener-mobile')
  })

  test('visual.pipeline.mobile: pipeline as a list of steps with its chart', async ({ page }) => {
    await open(page, '/terminal/pipeline')
    await page.getByTestId('template-price-and-trend').click()
    await expect(page.getByTestId('pipeline-step')).toHaveCount(4)
    await settleChart(page)
    await snap(page, 'pipeline-mobile')
  })

  test('visual.pricing-signed-out.mobile: pricing signed out', async ({ page, api }) => {
    await pricingAs(page, api, null)
    await expect(page.getByTestId('get-pro-signin')).toBeVisible()
    await snap(page, 'pricing-signed-out-mobile')
  })

  test('visual.pricing-free.mobile: pricing signed in on Free', async ({ page, api }) => {
    await pricingAs(page, api, 'free')
    await expect(page.getByTestId('pay-flow')).toBeVisible()
    await snap(page, 'pricing-free-mobile')
  })

  test('visual.pricing-pro.mobile: pricing signed in on Pro', async ({ page, api }) => {
    await pricingAs(page, api, 'pro')
    await expect(page.getByTestId('pro-badge')).toBeVisible()
    await snap(page, 'pricing-pro-mobile')
  })

  test('visual.pro-modal.mobile: Pro modal opened from a locked node', async ({ page }) => {
    await proModal(page)
    await snap(page, 'pro-modal-mobile')
  })
})
