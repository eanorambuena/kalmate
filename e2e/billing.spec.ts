// Billing: the plan pages and everything the Pro gate touches. Selectors use roles and data-testid only,
// never translated text, so the same steps run unchanged in every language (see billing.locales).
import { test, expect, open, settle } from './support/fixtures'
import { DEFAULT_PLAN } from './support/mock'
import type { Page } from '@playwright/test'

const nodes = (page: Page) => page.locator('.vue-flow__node')
const plan = (page: Page) => page.evaluate(() => localStorage.getItem('kalmate-plan'))
const modal = (page: Page) => page.getByTestId('pro-modal')

// Locked nodes carry aria-disabled, which Playwright treats as "not enabled"; the app still handles their
// clicks (it opens the Pro modal), so locked buttons receive a dispatched click instead of a pointer click.

/** Plans -> methods -> activation -> back on the plans screen as a Pro user. */
async function upgradeThroughPricing(page: Page) {
  await page.getByTestId('upgrade').click()
  await expect(page.getByTestId('pricing-methods')).toBeVisible()
  await page.getByTestId('method-github').click()
  await expect(page.getByTestId('pricing-activate')).toBeVisible()
  await page.getByTestId('activate-pro').click()
  await expect(page.getByTestId('plan-pro')).toHaveAttribute('data-current', 'true')
}

/** Adds a Pro node from the sidebar and reports whether it landed on the canvas. */
async function proNodeAdds(page: Page) {
  await page.getByTestId('node-smaIndicator').dispatchEvent('click')
  return (await nodes(page).count()) === 1
}

test('billing.plans-view: a new visitor is on the Free plan and can start an upgrade', async ({ page }) => {
  await open(page, '/terminal/pricing')
  await expect(page.getByTestId('pricing-plans')).toBeVisible()
  await expect(page.getByTestId('plan-free')).toHaveAttribute('data-current', 'true')
  await expect(page.getByTestId('plan-pro')).toHaveAttribute('data-current', 'false')
  await expect(page.getByTestId('upgrade')).toBeVisible()
})

test('billing.upgrade-steps: plans, then payment methods, then activation, then Pro is current', async ({ page }) => {
  await open(page, '/terminal/pricing')
  await page.getByTestId('upgrade').click()
  await expect(page.getByTestId('pricing-methods')).toBeVisible()
  for (const id of ['buda', 'mach', 'github']) await expect(page.getByTestId(`method-${id}`)).toBeVisible()
  await page.getByTestId('method-mach').click()
  await expect(page.getByTestId('pricing-activate')).toBeVisible()
  await expect(page.getByTestId('activate-pro')).toBeVisible()
  expect(await plan(page)).toBeNull() // nothing is unlocked before the explicit activation
  await page.getByTestId('activate-pro').click()
  await expect(page.getByTestId('pricing-plans')).toBeVisible()
  await expect(page.getByTestId('plan-pro')).toHaveAttribute('data-current', 'true')
  await expect(page.getByTestId('plan-free')).toHaveAttribute('data-current', 'false')
  await expect(page.getByTestId('upgrade')).toHaveCount(0)
  expect(await plan(page)).toBe('pro')
})

test('billing.back-buttons: Back steps from activation to methods and from methods to plans', async ({ page }) => {
  await open(page, '/terminal/pricing')
  await page.getByTestId('upgrade').click()
  await page.getByTestId('method-buda').click()
  await expect(page.getByTestId('pricing-activate')).toBeVisible()
  await page.getByTestId('back').click()
  await expect(page.getByTestId('pricing-methods')).toBeVisible()
  // Known bug in pages/terminal/pricing.vue: back() tests `selectedMethod` (a ref, always truthy), so this
  // step never reaches the plans screen. Drop this line when it is fixed.
  test.fail(true, 'pricing back() keeps the user on the methods step')
  await page.getByTestId('back').click()
  await expect(page.getByTestId('pricing-plans')).toBeVisible()
})

test('billing.plan-persists: the Pro plan is stored and survives a reload, unlocking the editor', async ({ page }) => {
  await open(page, '/terminal/pricing')
  await upgradeThroughPricing(page)
  await page.reload()
  await settle(page)
  expect(await plan(page)).toBe('pro')
  await open(page, '/terminal/pipeline')
  await expect(page.getByTestId('node-smaIndicator')).not.toHaveAttribute('data-locked', 'true')
})

test('billing.plan-badge-reload: the pricing page still marks Pro as the current plan after a reload', async ({ page }) => {
  await open(page, '/terminal/pricing')
  await upgradeThroughPricing(page)
  await page.reload()
  await settle(page)
  // Known bug in pages/terminal/pricing.vue: the plan is read from localStorage during setup, so the server
  // renders Free and hydration keeps that markup. A Pro user sees "Upgrade" again. Drop this line when fixed.
  test.fail(true, 'pricing page shows Free after reload for a Pro user (hydration mismatch)')
  await expect(page.getByTestId('plan-pro')).toHaveAttribute('data-current', 'true')
  await expect(page.getByTestId('upgrade')).toHaveCount(0)
})

test('billing.downgrade: choosing Free drops Pro and relocks the Pro nodes in the editor', async ({ page }) => {
  await open(page, '/terminal/pricing')
  await upgradeThroughPricing(page)
  await page.getByTestId('plan-free').click()
  await expect(page.getByTestId('plan-free')).toHaveAttribute('data-current', 'true')
  await expect(page.getByTestId('plan-pro')).toHaveAttribute('data-current', 'false')
  expect(await plan(page)).toBe('free')
  await page.reload()
  await settle(page)
  await expect(page.getByTestId('plan-free')).toHaveAttribute('data-current', 'true')
  await open(page, '/terminal/pipeline')
  await expect(page.getByTestId('node-smaIndicator')).toHaveAttribute('data-locked', 'true')
  expect(await proNodeAdds(page)).toBe(false)
  await expect(modal(page)).toBeVisible()
})

test('billing.node-gated: a Free user clicking a Pro node in the sidebar sees the Pro modal and gets no node', async ({ page }) => {
  await open(page, '/terminal/pipeline')
  await expect(page.getByTestId('node-smaIndicator')).toHaveAttribute('data-locked', 'true')
  await expect(page.getByTestId('node-symbolInput')).not.toHaveAttribute('data-locked', 'true')
  await page.getByTestId('node-smaIndicator').dispatchEvent('click')
  await expect(modal(page)).toBeVisible()
  await expect(nodes(page)).toHaveCount(0)
})

test('billing.node-gated-drawer: the Pro gate also holds in the phone node drawer', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await open(page, '/terminal/pipeline')
  await page.getByTestId('nodes-toggle').click()
  await page.getByTestId('node-rsiIndicator').dispatchEvent('click')
  await expect(modal(page)).toBeVisible()
  await expect(nodes(page)).toHaveCount(0)
})

test('billing.template-gated: a Free user choosing a Pro template sees the Pro modal and gets no nodes', async ({ page }) => {
  await open(page, '/terminal/pipeline')
  await page.getByTestId('template-forecast').click()
  await expect(modal(page)).toBeVisible()
  await expect(nodes(page)).toHaveCount(0)
})

test('billing.ai-gated: an AI plan with Pro nodes opens the Pro modal and adds nothing', async ({ page, api }) => {
  api.generatePlan = () => ({
    nodes: [
      { type: 'symbolInput', data: { symbol: 'AAPL' } },
      { type: 'priceFeed', data: {} },
      { type: 'smaIndicator', data: { period: 20 } },
      { type: 'chartOutput', data: {} },
    ],
    edges: [
      { source: 0, target: 1, sourceHandle: 'symbol', targetHandle: 'symbol' },
      { source: 1, target: 2, sourceHandle: 'priceSeries', targetHandle: 'priceSeries' },
      { source: 1, target: 3, sourceHandle: 'priceSeries', targetHandle: 'mainSeries' },
      { source: 2, target: 3, sourceHandle: 'smaSeries', targetHandle: 'overlayA' },
    ],
  })
  await open(page, '/terminal/pipeline')
  await page.getByTestId('ai-toggle').click()
  await page.getByTestId('ai-input').fill('chart AAPL with SMA 20')
  await page.getByTestId('ai-send').click()
  await expect(modal(page)).toBeVisible()
  await expect(nodes(page)).toHaveCount(0)
  expect(api.callsTo('/api/generate-pipeline')).toHaveLength(1)
})

test('billing.modal-close: the Pro modal closes with its close button and with Escape', async ({ page }) => {
  await open(page, '/terminal/pipeline')
  await page.getByTestId('node-smaIndicator').dispatchEvent('click')
  await page.getByTestId('pro-modal-close').click()
  await expect(modal(page)).toHaveCount(0)
  await page.getByTestId('node-smaIndicator').dispatchEvent('click')
  await expect(modal(page)).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(modal(page)).toHaveCount(0)
})

test('billing.modal-to-pricing: the Pro modal upgrade button leads to the pricing page', async ({ page }) => {
  await open(page, '/terminal/pipeline')
  await page.getByTestId('node-smaIndicator').dispatchEvent('click')
  await page.getByTestId('pro-modal-upgrade').click()
  await expect(page).toHaveURL(/\/terminal\/pricing$/)
  await expect(page.getByTestId('pricing-plans')).toBeVisible()
})

test('billing.unlock-after-upgrade: upgrading unlocks Pro nodes, Pro templates and AI plans, also after a reload', async ({ page, api }) => {
  api.generatePlan = () => DEFAULT_PLAN
  await open(page, '/terminal/pipeline')
  await page.getByTestId('node-smaIndicator').dispatchEvent('click')
  await page.getByTestId('pro-modal-upgrade').click()
  await expect(page.getByTestId('pricing-plans')).toBeVisible()
  await settle(page)
  await upgradeThroughPricing(page)

  await open(page, '/terminal/pipeline')
  await expect(page.getByTestId('node-smaIndicator')).not.toHaveAttribute('data-locked', 'true')
  expect(await proNodeAdds(page)).toBe(true)
  await expect(modal(page)).toHaveCount(0)

  await expect.poll(() => page.evaluate(() => localStorage.getItem('kalmate-pipeline')?.includes('smaIndicator'))).toBe(true)
  await page.reload()
  await settle(page)
  await expect(nodes(page)).toHaveCount(1) // autosaved canvas
  await expect(page.getByTestId('node-smaIndicator')).not.toHaveAttribute('data-locked', 'true')
  page.once('dialog', d => d.accept())
  await page.getByTestId('clear-all').click()
  await expect(nodes(page)).toHaveCount(0)
  await page.getByTestId('template-forecast').click()
  await expect(modal(page)).toHaveCount(0)
  await expect(nodes(page)).toHaveCount(5)
})

// One test per language would repeat the flow id, so the languages run inside this single owning test.
test('billing.locales: the whole upgrade flow behaves the same in Spanish and Portuguese', async ({ page, context, baseURL }) => {
  for (const locale of ['es', 'pt']) {
    await context.clearCookies()
    await context.addCookies([{ name: 'kalmate-locale', value: locale, url: baseURL! }])
    await open(page, '/terminal/pipeline')
    await page.evaluate(() => localStorage.removeItem('kalmate-plan'))
    await expect(page.locator('html')).toHaveAttribute('lang', locale)

    // Free: Pro node is gated.
    await page.getByTestId('node-smaIndicator').dispatchEvent('click')
    await expect(modal(page)).toBeVisible()
    await expect(nodes(page)).toHaveCount(0)
    await page.getByTestId('pro-modal-close').click()

    // Upgrade through the three steps.
    await open(page, '/terminal/pricing')
    await expect(page.getByTestId('plan-free')).toHaveAttribute('data-current', 'true')
    await upgradeThroughPricing(page)

    // Pro: the same node now lands on the canvas.
    await open(page, '/terminal/pipeline')
    expect(await proNodeAdds(page)).toBe(true)

    // Downgrade relocks it.
    await open(page, '/terminal/pricing')
    await page.getByTestId('plan-free').click()
    await expect(page.getByTestId('plan-free')).toHaveAttribute('data-current', 'true')
    expect(await plan(page)).toBe('free')
    await open(page, '/terminal/pipeline')
    await expect(page.getByTestId('node-smaIndicator')).toHaveAttribute('data-locked', 'true')
    // Reset the canvas for the next language.
    await page.evaluate(() => localStorage.removeItem('kalmate-pipeline'))
  }
})
