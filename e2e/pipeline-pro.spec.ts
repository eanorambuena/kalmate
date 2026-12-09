// Pipeline Pro gates against the server plan, on the real server. Every account becomes Pro (or Free again)
// through the real checkout, webhook and cancel routes. Nothing in the browser sets the plan.
// The node lock on the canvas (`node-smaIndicator`) is covered by billing.spec.ts (billing.pipeline-lock).
import { test as base, expect } from '@playwright/test'
import { PRICING, open, register, payWithFake } from './support/billing-helpers'

const test = base.extend({
  page: async ({ page }, use) => {
    await page.addInitScript(() => { try { localStorage.setItem('kalmate-pipeline-tutorial', 'done') } catch { /* ignore */ } })
    await use(page)
  },
})

const PRO_TEMPLATE = 'forecast'
const PRO_NODE_TEXT = 'This node needs the Pro plan'

/** A saved graph that uses one Pro node (smaIndicator). */
const PRO_GRAPH = {
  nodes: [{ id: 'sma-1', type: 'custom', position: { x: 80, y: 80 }, data: { type: 'smaIndicator' } }],
  edges: [],
  counter: 1,
  autorun: true,
}

test('pipeline-pro.template: a Pro template is locked on Free, opens the Pro modal (which can be dismissed to keep using Free), and applies after paying', async ({ page, request, baseURL }) => {
  await register(page, PRICING)
  await open(page, '/terminal/pipeline')
  await expect(page.getByTestId(`template-${PRO_TEMPLATE}`)).toHaveAttribute('data-locked', 'true')
  await page.getByTestId(`template-${PRO_TEMPLATE}`).click()
  await expect(page.getByTestId('pro-modal')).toBeVisible()
  await expect(page.locator('.vue-flow__node')).toHaveCount(0)
  await page.getByTestId('pro-modal-free').click()
  await expect(page.getByTestId('pro-modal')).toHaveCount(0)
  await expect(page.getByTestId('template-price-and-trend')).toBeVisible()

  await payWithFake(page, request, baseURL!, 'pro-template@example.com')
  await open(page, '/terminal/pipeline')
  await expect(page.getByTestId(`template-${PRO_TEMPLATE}`)).not.toHaveAttribute('data-locked', 'true')
  await page.getByTestId(`template-${PRO_TEMPLATE}`).click()
  await expect(page.locator('.vue-flow__node').first()).toBeVisible()
})

test('pipeline-pro.ai: an AI plan with a Pro node opens the Pro modal on Free and adds nothing', async ({ page }) => {
  await register(page, PRICING)
  await page.route('**/api/generate-pipeline', route => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({ nodes: [{ type: 'smaIndicator', data: {} }], edges: [] }),
  }))
  await open(page, '/terminal/pipeline')
  await page.getByTestId('ai-toggle').click()
  await page.getByTestId('ai-input').fill('moving average of AAPL')
  await page.getByTestId('ai-send').click()
  await expect(page.getByTestId('pro-modal')).toBeVisible()
  await expect(page.locator('.vue-flow__node')).toHaveCount(0)
})

test('pipeline-pro.load: a saved pipeline with a Pro node opens the Pro modal on Free and does not load', async ({ page }) => {
  await register(page, PRICING)
  await open(page, '/terminal/pipeline')
  await page.evaluate((graph) => {
    localStorage.setItem('kalmate-pipelines', JSON.stringify([
      { name: 'Pro chart', data: JSON.stringify(graph), savedAt: new Date().toISOString() },
    ]))
  }, PRO_GRAPH)
  await page.reload()
  await page.getByTestId('saver-toggle').click()
  await page.getByTestId('saver-load').click()
  await expect(page.getByTestId('pro-modal')).toBeVisible()
  await expect(page.locator('.vue-flow__node')).toHaveCount(0)
})

test('pipeline-pro.runner: a Pro node runs on Pro and is refused after a downgrade', async ({ page, request, baseURL }) => {
  await register(page, PRICING)
  await payWithFake(page, request, baseURL!, 'pro-runner@example.com')
  await open(page, '/terminal/pipeline')
  await page.evaluate((graph) => localStorage.setItem('kalmate-pipeline', JSON.stringify(graph)), PRO_GRAPH)
  await page.reload()
  await expect(page.getByTestId('node-smaIndicator')).not.toHaveAttribute('data-locked', 'true')
  await expect(page.getByText(PRO_NODE_TEXT)).toHaveCount(0)

  // Downgrade through the real cancel route. The plan is server-side, so the graph stays and the runner refuses it.
  await open(page, PRICING)
  await page.getByTestId('cancel-open').click()
  await page.getByTestId('cancel-confirm').click()
  await expect(page.getByTestId('cancel-done')).toBeVisible()

  await open(page, '/terminal/pipeline')
  await expect(page.getByTestId('node-smaIndicator')).toHaveAttribute('data-locked', 'true')
  await expect(page.getByText(PRO_NODE_TEXT).first()).toBeVisible()
})
