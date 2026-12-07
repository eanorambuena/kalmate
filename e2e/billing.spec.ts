// Billing: the plan pages and everything the Pro gate touches. Selectors use roles and data-testid only,
// never translated text, so the same steps run unchanged in every language (see billing.locales).
import { test, expect, open, settle } from './support/fixtures'
import type { Page } from '@playwright/test'

// The anonymous plan (cookie and localStorage) drives the plan pages and the sidebar. Pipeline runs and
// their locks follow the server: a signed-out visitor is Free there, so only a signed-in Pro account
// unlocks Pro nodes. A signed-in account's plan is stored on the server and cannot be changed locally;
// that rule is covered by auth.plan-locked in auth.spec.ts.
test.beforeEach(({ api }) => {
  api.user = null
})

const nodes = (page: Page) => page.locator('.vue-flow__node')
const plan = (page: Page) => page.evaluate(() => localStorage.getItem('kalmate-plan'))
const modal = (page: Page) => page.getByTestId('pro-modal')

/** A saved/exported pipeline holding one Pro node (SMA). */
const PRO_PIPELINE = {
  nodes: [{ id: 'node_1', type: 'smaIndicator', position: { x: 100, y: 100 }, data: { type: 'smaIndicator', period: 20 } }],
  edges: [],
}

/** Collects Vue hydration warnings from the console. */
function hydrationWarnings(page: Page): string[] {
  const out: string[] = []
  page.on('console', (m) => {
    if (/hydration/i.test(m.text())) out.push(m.text())
  })
  return out
}

/** Pays with `methodId` on the pricing page and checks that Pro is active and stored. */
async function activateWith(page: Page, methodId: string) {
  await open(page, '/terminal/pricing')
  await page.getByTestId('upgrade').click()
  await page.getByTestId(`method-${methodId}`).click()
  await expect(page.getByTestId('pricing-activate')).toBeVisible()
  await page.getByTestId('activate-pro').click()
  await expect(page.getByTestId('plan-pro')).toHaveAttribute('data-current', 'true')
  await expect(page.getByTestId('activation-notice')).toHaveCount(0)
  expect(await plan(page)).toBe('pro')
  const cookies = await page.context().cookies()
  expect(cookies.find(c => c.name === 'kalmate-plan')?.value).toBe('pro')
}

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
  expect(await plan(page)).not.toBe('pro') // nothing is unlocked before the explicit activation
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
  await page.getByTestId('back').click()
  await expect(page.getByTestId('pricing-plans')).toBeVisible()
})

test('billing.plan-persists: the anonymous Pro plan is stored and survives a reload; the server still treats a signed-out visitor as Free', async ({ page }) => {
  await open(page, '/terminal/pricing')
  await upgradeThroughPricing(page)
  await page.reload()
  await settle(page)
  expect(await plan(page)).toBe('pro')
  await open(page, '/terminal/pipeline')
  await expect(page.getByTestId('node-smaIndicator')).toHaveAttribute('data-locked', 'true')
})

test('billing.plan-badge-reload: the pricing page still marks Pro as the current plan after a reload', async ({ page }) => {
  await open(page, '/terminal/pricing')
  await upgradeThroughPricing(page)
  await page.reload()
  await settle(page)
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

test('billing.unlock-after-upgrade: a signed-in Pro account unlocks Pro nodes and templates, also after a reload', async ({ page, api }) => {
  api.user = { username: 'e2e-user', plan: 'pro' }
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
test('billing.locales: the whole upgrade flow behaves the same in Spanish', async ({ page, context, baseURL }) => {
  for (const locale of ['es']) {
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

    // Signed out, the server still treats this visitor as Free: the Pro node stays locked.
    await open(page, '/terminal/pipeline')
    expect(await proNodeAdds(page)).toBe(false)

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

test('billing.activate-buda: paying with Buda activates Pro', async ({ page }) => {
  await activateWith(page, 'buda')
})

test('billing.activate-mach: paying with MACH activates Pro', async ({ page }) => {
  await activateWith(page, 'mach')
})

test('billing.activate-github: paying with GitHub Sponsors activates Pro', async ({ page }) => {
  await activateWith(page, 'github')
})

test('billing.saved-load-gated: a Free user loading a saved pipeline with Pro nodes sees the Pro modal', async ({ page }) => {
  await page.addInitScript((data) => {
    localStorage.setItem('kalmate-pipelines', JSON.stringify([{ name: 'Pro one', data, savedAt: '2026-01-01T00:00:00.000Z' }]))
  }, JSON.stringify(PRO_PIPELINE))
  await open(page, '/terminal/pipeline')
  await page.getByTestId('saver-toggle').click()
  await page.getByTestId('saver-load').click()
  await expect(modal(page)).toBeVisible()
  await expect(nodes(page)).toHaveCount(0)
})

test('billing.import-gated: a Free user importing a JSON pipeline with Pro nodes sees the Pro modal', async ({ page }) => {
  await open(page, '/terminal/pipeline')
  await page.getByTestId('saver-toggle').click()
  await page.getByTestId('saver-file').setInputFiles({
    name: 'pro.pipeline.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(PRO_PIPELINE)),
  })
  await expect(modal(page)).toBeVisible()
  await expect(page.getByTestId('saver-load')).toHaveCount(0)
})

test('billing.import-size-cap: a file over 1 MB is refused with an error', async ({ page }) => {
  await open(page, '/terminal/pipeline')
  await page.getByTestId('saver-toggle').click()
  await page.getByTestId('saver-file').setInputFiles({
    name: 'big.pipeline.json', mimeType: 'application/json', buffer: Buffer.alloc(1024 * 1024 + 1, 32),
  })
  await expect(page.getByTestId('saver-import-error')).toBeVisible()
  await expect(page.getByTestId('saver-load')).toHaveCount(0)
})

test('billing.runner-gated: a signed-in account downgraded on the server sees its Pro nodes fail with proRequired instead of running', async ({ page, api }) => {
  api.user = { username: 'e2e-user', plan: 'pro' }
  await open(page, '/terminal/pipeline')
  expect(await proNodeAdds(page)).toBe(true)
  await expect.poll(() => page.evaluate(() => localStorage.getItem('kalmate-pipeline')?.includes('smaIndicator'))).toBe(true)
  api.user = { username: 'e2e-user', plan: 'free' }
  await open(page, '/terminal/pipeline')
  await expect(nodes(page)).toHaveCount(1)
  await expect(page.getByTestId('node-smaIndicator')).toHaveAttribute('data-locked', 'true')
  await expect(page.getByTestId('error-count')).toHaveAttribute('data-count', '1')
})

test('billing.legacy-pro: a localStorage-only Pro user (no cookie) is Pro without hydration warnings', async ({ page }) => {
  const warnings = hydrationWarnings(page)
  await page.addInitScript(() => {
    if (!sessionStorage.getItem('seeded')) {
      localStorage.setItem('kalmate-plan', 'pro')
      sessionStorage.setItem('seeded', '1')
    }
  })
  await open(page, '/terminal/pricing')
  await expect(page.getByTestId('plan-pro')).toHaveAttribute('data-current', 'true')
  await expect(page.getByTestId('upgrade')).toHaveCount(0)
  expect((await page.context().cookies()).find(c => c.name === 'kalmate-plan')?.value).toBe('pro')
  await page.reload()
  await settle(page)
  await expect(page.getByTestId('plan-pro')).toHaveAttribute('data-current', 'true')
  expect(warnings).toEqual([])
})

test('billing.cookie-precedence: the plan cookie wins over a stale localStorage value, without hydration warnings', async ({ page, context, baseURL }) => {
  const warnings = hydrationWarnings(page)
  await context.addCookies([{ name: 'kalmate-plan', value: 'pro', url: baseURL! }])
  await page.addInitScript(() => {
    if (!sessionStorage.getItem('seeded')) {
      localStorage.setItem('kalmate-plan', 'free')
      sessionStorage.setItem('seeded', '1')
    }
  })
  await open(page, '/terminal/pricing')
  await expect(page.getByTestId('plan-pro')).toHaveAttribute('data-current', 'true')
  await expect(page.getByTestId('upgrade')).toHaveCount(0)
  await expect.poll(() => plan(page)).toBe('pro')
  expect(warnings).toEqual([])
})

test('billing.cross-tab: activating Pro in another tab does not unlock pipeline nodes for a signed-out visitor', async ({ page, context, api }) => {
  await open(page, '/terminal/pipeline')
  await expect(page.getByTestId('node-smaIndicator')).toHaveAttribute('data-locked', 'true')
  const entitlementReads = api.callsTo('/api/pipeline/entitlements').length
  const other = await context.newPage()
  await activateWith(other, 'buda')
  // The storage event reaches this tab, which re-reads what the server allows.
  await expect.poll(() => api.callsTo('/api/pipeline/entitlements').length).toBeGreaterThan(entitlementReads)
  await expect(page.getByTestId('node-smaIndicator')).toHaveAttribute('data-locked', 'true')
  await other.close()
})

test('billing.modal-fits-phone: at 390px the Pro modal and its buttons stay inside the viewport', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await open(page, '/terminal/pipeline')
  await page.getByTestId('nodes-toggle').click()
  await page.getByTestId('node-rsiIndicator').dispatchEvent('click')
  await expect(modal(page)).toBeVisible()
  const box = (await modal(page).boundingBox())!
  expect(box.x).toBeGreaterThanOrEqual(0)
  expect(box.x + box.width).toBeLessThanOrEqual(390)
  expect(box.y).toBeGreaterThanOrEqual(0)
  expect(box.y + box.height).toBeLessThanOrEqual(844)
  await expect(page.getByTestId('pro-modal-close')).toBeInViewport({ ratio: 1 })
  await page.getByTestId('pro-modal-upgrade').scrollIntoViewIfNeeded()
  await expect(page.getByTestId('pro-modal-upgrade')).toBeInViewport({ ratio: 1 })
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
})
