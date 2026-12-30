import { test, expect, open, settle } from './support/fixtures'
import type { Page } from '@playwright/test'

const nodes = (page: Page) => page.locator('.vue-flow__node')
const edges = (page: Page) => page.locator('.vue-flow__edge')
const node = (page: Page, type: string) => page.locator(`.vue-flow__node[data-id^="${type}-"]`)

/** Loads a free template onto an empty canvas. */
async function loadTemplate(page: Page, id: string) {
  await page.getByTestId(`template-${id}`).click()
  await expect(nodes(page).first()).toBeVisible()
}

test('pipeline.empty-state: an empty canvas offers starter templates and the AI entry point', async ({ page }) => {
  await open(page, '/terminal/pipeline')
  await expect(page.getByTestId('template-price-and-trend')).toBeVisible()
  await expect(page.getByTestId('template-forecast')).toContainText('PRO')
  await expect(page.getByTestId('template-compare-two-assets')).toBeVisible()
  await expect(nodes(page)).toHaveCount(0)
})

test('pipeline.tutorial: first visit shows the tutorial, which walks through its steps and stays dismissed', async ({ page }) => {
  await page.addInitScript(() => {
    if (!sessionStorage.getItem('tutorial-reset')) {
      localStorage.removeItem('kalmate-pipeline-tutorial')
      sessionStorage.setItem('tutorial-reset', '1')
    }
  })
  await open(page, '/terminal/pipeline')
  const dialogNext = page.getByRole('button', { name: 'Next' })
  await expect(dialogNext).toBeVisible()
  await expect(page.getByRole('dialog', { name: 'Pipeline editor tutorial' })).toBeVisible()
  await expect(page.getByTestId('tutorial-progress')).toHaveText('Step 1 of 4')
  for (let i = 0; i < 3; i++) await dialogNext.click()
  await page.getByRole('button', { name: 'Start building' }).click()
  await expect(dialogNext).toHaveCount(0)
  expect(await page.evaluate(() => localStorage.getItem('kalmate-pipeline-tutorial'))).toBe('done')
  await page.reload()
  await settle(page)
  await expect(page.getByTestId('template-price-and-trend')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Next' })).toHaveCount(0)
})

test('pipeline.search-nodes: the sidebar search filters the node list', async ({ page }) => {
  await open(page, '/terminal/pipeline')
  await expect(page.getByTestId('node-priceFeed')).toBeVisible()
  await page.getByTestId('node-search').fill('kalman')
  await expect(page.getByTestId('node-kalmanFilter')).toBeVisible()
  await expect(page.getByTestId('node-priceFeed')).toHaveCount(0)
})

test('pipeline.add-node-sidebar: clicking a node in the desktop sidebar adds it to the canvas', async ({ page }) => {
  await open(page, '/terminal/pipeline')
  await page.getByTestId('node-symbolInput').click()
  await expect(node(page, 'symbolInput')).toBeVisible()
  await expect(nodes(page)).toHaveCount(1)
  // The empty-state templates give way to the canvas.
  await expect(page.getByTestId('template-price-and-trend')).toHaveCount(0)
})

test('pipeline.add-node-drawer: on a phone the Node button opens a sheet that closes after adding', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await open(page, '/terminal/pipeline')
  await expect(page.getByTestId('node-symbolInput')).toBeHidden()
  await page.getByTestId('nodes-toggle').click()
  await expect(page.getByTestId('node-symbolInput')).toBeVisible()
  await page.getByTestId('node-symbolInput').click()
  await expect(page.getByTestId('pipeline-step')).toHaveCount(1)
  await expect(page.getByTestId('node-symbolInput')).toBeHidden()
})

test('pipeline.phone-list: a phone shows the pipeline as a list in data order, where sources can be changed, and can switch to the diagram', async ({ page, api }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await open(page, '/terminal/pipeline')
  await page.getByTestId('template-price-and-trend').click()
  const steps = page.getByTestId('pipeline-step')
  await expect(steps).toHaveCount(4)
  expect(await steps.evaluateAll(els => els.map(el => (el as HTMLElement).dataset.type))).toEqual(['symbolInput', 'priceFeed', 'kalmanFilter', 'chartOutput'])
  await expect(page.getByTestId('pipeline-title')).toHaveText('Price and trend')
  // The page itself does not scroll: only the list does.
  await expect(page.locator('[data-type="chartOutput"] canvas').first()).toBeAttached()
  expect(await page.getByTestId('pipeline-steps').evaluate(el => el.parentElement!.scrollHeight > el.parentElement!.clientHeight)).toBe(true)

  await steps.first().getByRole('textbox').fill('MSFT')
  await expect.poll(() => api.callsTo('/api/pipeline/run').at(-1)?.body.nodes.find((n: { type: string }) => n.type === 'symbolInput').data.symbol).toBe('MSFT')

  const kalman = page.locator('[data-testid="pipeline-step"][data-type="kalmanFilter"]')
  await kalman.getByRole('button', { name: /Kalman Filter/ }).click()
  await expect(kalman.getByLabel(/comes from/)).toHaveValue(/^priceFeed-\d+::priceSeries$/)
  await kalman.getByLabel(/comes from/).selectOption('')
  await expect.poll(() => api.callsTo('/api/pipeline/run').at(-1)?.body.edges.length).toBe(3)

  await page.getByTestId('more-tools').click()
  await page.getByRole('button', { name: 'Show as a diagram' }).click()
  await expect(nodes(page)).toHaveCount(4)
  await expect(edges(page)).toHaveCount(3)
})

test('pipeline.connect: dragging from an output handle to an input handle creates an edge', async ({ page }) => {
  await open(page, '/terminal/pipeline')
  await page.getByTestId('node-symbolInput').click()
  await page.getByTestId('node-priceFeed').click()
  await expect(nodes(page)).toHaveCount(2)
  await page.locator('.vue-flow__controls-fitview').click() // both nodes on screen
  // Each handle has an invisible twin for dragging from the other side, so aim by coordinates.
  const centre = async (type: string) => {
    const box = (await node(page, type).locator('.vue-flow__handle[data-handleid="symbol"]').boundingBox())!
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
  }
  await expect.poll(async () => (await centre('priceFeed')).y).toBeLessThan(800)
  const from = await centre('symbolInput')
  const to = await centre('priceFeed')
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  await page.mouse.move((from.x + to.x) / 2, (from.y + to.y) / 2, { steps: 5 })
  await page.mouse.move(to.x, to.y, { steps: 5 })
  await page.mouse.up()
  await expect(edges(page)).toHaveCount(1)
})

test('pipeline.keyboard-connect: nodes are named for screen readers and the Connect panel links ports without a mouse', async ({ page }) => {
  await open(page, '/terminal/pipeline')
  await page.getByTestId('node-symbolInput').click()
  await page.getByTestId('node-priceFeed').click()
  await expect(nodes(page)).toHaveCount(2)
  await expect(node(page, 'symbolInput')).toHaveAttribute('aria-label', /^Node Symbol/)
  await page.getByTestId('connect-toggle').focus()
  await page.keyboard.press('Enter')
  await expect(page.getByTestId('connect-from')).toBeFocused()
  // Defaults pick the first output and an input on another node: Symbol -> Price Feed.
  await page.getByTestId('connect-submit').click()
  await expect(edges(page)).toHaveCount(1)
  await expect(page.getByTestId('connect-message')).toHaveText('Connected.')
  await page.keyboard.press('Escape')
  await expect(page.getByTestId('connect-panel')).toHaveCount(0)
  await expect(page.getByTestId('connect-toggle')).toBeFocused()
})

test('pipeline.template-load: a template builds its nodes and connections', async ({ page }) => {
  await open(page, '/terminal/pipeline')
  await loadTemplate(page, 'price-and-trend')
  await expect(nodes(page)).toHaveCount(4)
  await expect(edges(page)).toHaveCount(4)
})

test('pipeline.run-chart: running a pipeline fetches prices and draws the chart', async ({ page, api }) => {
  await open(page, '/terminal/pipeline')
  await loadTemplate(page, 'price-and-trend')
  // Auto-run is on, so the template runs by itself; pressing Run again is also allowed.
  // The run is one POST to the server; the market-data fetch happens there, not in the browser.
  await expect.poll(() => api.callsTo('/api/pipeline/run').length).toBeGreaterThan(0)
  const run = api.callsTo('/api/pipeline/run').at(-1)!
  expect(run.body.nodes.map((n: { type: string }) => n.type)).toEqual(expect.arrayContaining(['symbolInput', 'priceFeed', 'chartOutput']))
  expect(run.body.nodes.find((n: { type: string }) => n.type === 'symbolInput').data.symbol).toBe('AAPL')
  await expect(node(page, 'chartOutput').locator('canvas').first()).toBeVisible()
  await page.getByTestId('autorun').click()
  await page.getByTestId('run').click()
  await expect(node(page, 'chartOutput').locator('canvas').first()).toBeVisible()
})

test('pipeline.delete-node: selecting a node and pressing Backspace removes it', async ({ page }) => {
  await open(page, '/terminal/pipeline')
  await page.getByTestId('node-symbolInput').click()
  await node(page, 'symbolInput').click({ position: { x: 20, y: 10 } })
  await page.keyboard.press('Backspace')
  await expect(nodes(page)).toHaveCount(0)
})

test('pipeline.clear-all: Clear All asks for confirmation and empties the canvas', async ({ page }) => {
  await open(page, '/terminal/pipeline')
  await loadTemplate(page, 'price-and-trend')
  page.once('dialog', d => d.accept())
  await page.getByTestId('clear-all').click()
  await expect(nodes(page)).toHaveCount(0)
  await expect(page.getByTestId('template-price-and-trend')).toBeVisible()
})

test('pipeline.reload-framed: a saved pipeline is shown whole after a reload', async ({ page }) => {
  await open(page, '/terminal/pipeline')
  await page.getByTestId('template-price-and-trend').click()
  await expect(page.locator('.vue-flow__node')).toHaveCount(4)
  await page.waitForFunction(() => Object.values(localStorage).some(v => v.includes('chartOutput')))
  await page.reload()
  await expect(page.locator('.vue-flow__node')).toHaveCount(4)
  const inside = () => page.evaluate(() => {
    const pane = document.querySelector('.vue-flow')!.getBoundingClientRect()
    return [...document.querySelectorAll('.vue-flow__node')].every((node) => {
      const box = node.getBoundingClientRect()
      return box.left >= pane.left && box.right <= pane.right && box.top >= pane.top && box.bottom <= pane.bottom
    })
  })
  await expect.poll(inside).toBe(true)
})

test('pipeline.autosave: the canvas survives a reload', async ({ page }) => {
  await open(page, '/terminal/pipeline')
  await loadTemplate(page, 'price-and-trend')
  await expect.poll(() => page.evaluate(() => !!localStorage.getItem('kalmate-pipeline'))).toBe(true)
  await page.reload()
  await settle(page)
  await expect(nodes(page)).toHaveCount(4)
  await expect(edges(page)).toHaveCount(4)
})

test('pipeline.ai-generate: describing a pipeline calls the AI endpoint and builds the returned plan', async ({ page, api }) => {
  await open(page, '/terminal/pipeline')
  await page.getByTestId('ai-toggle').click()
  await page.getByTestId('ai-input').fill('chart MSFT')
  await page.getByTestId('ai-send').click()
  await expect(nodes(page)).toHaveCount(3)
  await expect(edges(page)).toHaveCount(2)
  expect(api.callsTo('/api/generate-pipeline')[0]!.body).toEqual({ query: 'chart MSFT' })
})

test('pipeline.ai-fallback: when the AI endpoint fails the local generator still builds a pipeline', async ({ page, api }) => {
  api.generatePlan = null
  await open(page, '/terminal/pipeline')
  await page.getByTestId('ai-toggle').click()
  await page.getByTestId('ai-input').fill('chart AAPL')
  await page.getByTestId('ai-send').click()
  await expect(node(page, 'symbolInput')).toBeVisible()
  await expect(node(page, 'priceFeed')).toBeVisible()
  await expect(node(page, 'chartOutput')).toBeVisible()
})

test('pipeline.ai-invalid: a query that describes nothing is rejected without touching the canvas', async ({ page, api }) => {
  await open(page, '/terminal/pipeline')
  await page.getByTestId('ai-toggle').click()
  await page.getByTestId('ai-input').fill('hi')
  await page.getByTestId('ai-send').click()
  await expect(page.getByTestId('ai-panel')).toContainText('Describe the pipeline you want to build')
  expect(api.callsTo('/api/generate-pipeline')).toHaveLength(0)
  await expect(nodes(page)).toHaveCount(0)
})

test('pipeline.ai-rate-limited: a 429 from the AI endpoint still builds a pipeline locally and says when AI is back', async ({ page, api }) => {
  api.generateRetryAfter = 42
  await open(page, '/terminal/pipeline')
  await page.getByTestId('ai-toggle').click()
  await expect(page.getByTestId('ai-input')).toBeFocused()
  await page.getByTestId('ai-input').fill('chart AAPL')
  await page.getByTestId('ai-send').click()
  await expect(node(page, 'chartOutput')).toBeVisible()
  await expect(page.getByTestId('ai-rate-limited')).toContainText(/about (42|41|40) s/)
})

test('pipeline.ai-quota: when the daily AI quota is used up the panel says so, links to the plans and adds nothing', async ({ page, api }) => {
  api.generateQuotaLimit = 5
  await open(page, '/terminal/pipeline')
  await page.getByTestId('ai-toggle').click()
  await page.getByTestId('ai-input').fill('chart AAPL')
  await page.getByTestId('ai-send').click()
  await expect(page.getByTestId('ai-panel')).toContainText('You have used all 5 AI generations for today')
  await expect(page.getByTestId('ai-quota-reached')).toContainText('Free accounts get 5 AI generations a day; Pro gets 100.')
  await expect(page.getByTestId('ai-quota-pricing')).toHaveAttribute('href', '/terminal/pricing')
  await expect(nodes(page)).toHaveCount(0)
})

test('pipeline.ai-example-keyboard: an example prompt builds a pipeline and Escape closes the panel back to its toggle', async ({ page }) => {
  await open(page, '/terminal/pipeline')
  await page.getByTestId('ai-toggle').click()
  await page.getByTestId('ai-example').first().click()
  await expect(node(page, 'chartOutput')).toBeVisible()
  await page.getByTestId('ai-input').press('Escape')
  await expect(page.getByTestId('ai-panel')).toHaveCount(0)
  await expect(page.getByTestId('ai-toggle')).toBeFocused()
})

test('pipeline.plan-replace-undo: Replace swaps the canvas for the new plan and Undo restores the old one', async ({ page }) => {
  await open(page, '/terminal/pipeline')
  await loadTemplate(page, 'price-and-trend')
  await expect(nodes(page)).toHaveCount(4)
  await page.getByTestId('ai-toggle').click()
  await page.getByTestId('ai-input').fill('chart MSFT')
  await page.getByTestId('ai-send').click()
  await page.getByTestId('plan-replace').click()
  await expect(nodes(page)).toHaveCount(3)
  await page.getByTestId('undo-replace').click()
  await expect(nodes(page)).toHaveCount(4)
  await expect(node(page, 'kalmanFilter')).toBeVisible()
})

test('pipeline.plan-add: "Add next to it" keeps the current nodes and appends the new plan', async ({ page }) => {
  await open(page, '/terminal/pipeline')
  await loadTemplate(page, 'price-and-trend')
  await page.getByTestId('ai-toggle').click()
  await page.getByTestId('ai-input').fill('chart MSFT')
  await page.getByTestId('ai-send').click()
  await page.getByTestId('plan-add').click()
  await expect(nodes(page)).toHaveCount(7)
})

test('pipeline.plan-cancel: cancelling the Replace/Add choice leaves the canvas unchanged', async ({ page }) => {
  await open(page, '/terminal/pipeline')
  await loadTemplate(page, 'price-and-trend')
  await page.getByTestId('ai-toggle').click()
  await page.getByTestId('ai-input').fill('chart MSFT')
  await page.getByTestId('ai-send').click()
  await page.getByTestId('plan-cancel').click()
  await expect(page.getByTestId('plan-replace')).toHaveCount(0)
  await expect(nodes(page)).toHaveCount(4)
})

test('pipeline.save-load: a named pipeline can be saved, cleared away and loaded back', async ({ page }) => {
  await open(page, '/terminal/pipeline')
  await loadTemplate(page, 'price-and-trend')
  await expect.poll(() => page.evaluate(() => !!localStorage.getItem('kalmate-pipeline'))).toBe(true)
  await page.getByTestId('saver-toggle').click()
  await page.getByTestId('saver-name').fill('My trend')
  await page.getByTestId('saver-save').click()
  await expect(page.getByTestId('saver-load')).toHaveText('My trend')
  page.once('dialog', d => d.accept())
  await page.getByTestId('clear-all').click()
  await expect(nodes(page)).toHaveCount(0)
  await page.getByTestId('saver-load').click()
  await expect(nodes(page)).toHaveCount(4)
  await expect(edges(page)).toHaveCount(4)
})

/** Opens the saver with one saved pipeline called "My trend". */
async function withSavedPipeline(page: Page) {
  await open(page, '/terminal/pipeline')
  await loadTemplate(page, 'price-and-trend')
  await expect.poll(() => page.evaluate(() => !!localStorage.getItem('kalmate-pipeline'))).toBe(true)
  await page.getByTestId('saver-toggle').click()
  await page.getByTestId('saver-name').fill('My trend')
  await page.getByTestId('saver-save').click()
  await expect(page.getByTestId('saver-load')).toHaveText('My trend')
}

test('pipeline.saver-limit: the Free plan keeps 3 saved pipelines; a 4th is refused with a link to the plans until one is deleted', async ({ page }) => {
  await open(page, '/terminal/pipeline')
  await page.evaluate(() => {
    const graph = JSON.stringify({ nodes: [], edges: [], counter: 0, autorun: false })
    localStorage.setItem('kalmate-pipeline', graph)
    localStorage.setItem('kalmate-pipelines', JSON.stringify(['A', 'B', 'C'].map(name => ({ name, data: graph, savedAt: new Date().toISOString() }))))
  })
  await page.reload()
  await page.getByTestId('saver-toggle').click()
  await expect(page.getByTestId('saver-count')).toHaveText('3 of 3 saved pipelines')
  await page.getByTestId('saver-name').fill('Fourth')
  await page.getByTestId('saver-save').click()
  await expect(page.getByTestId('saver-limit')).toContainText('The Free plan keeps up to 3 saved pipelines')
  await expect(page.getByTestId('saver-limit-pricing')).toHaveAttribute('href', '/terminal/pricing')
  await expect(page.getByTestId('saver-load')).toHaveCount(3)
  await page.getByTestId('saver-delete').first().click()
  await page.getByTestId('saver-save').click()
  await expect(page.getByTestId('saver-load')).toHaveCount(3)
  await expect(page.getByTestId('saver-load').last()).toHaveText('Fourth')
  await expect(page.getByTestId('saver-limit')).toHaveCount(0)
})

test('pipeline.saver-rename: a saved pipeline can be renamed', async ({ page }) => {
  await withSavedPipeline(page)
  await page.getByTestId('saver-load').hover()
  await page.getByTestId('saver-rename').click()
  await page.getByTestId('saver-rename-input').fill('Renamed')
  await page.getByTestId('saver-rename-ok').click()
  await expect(page.getByTestId('saver-load')).toHaveText('Renamed')
})

test('pipeline.saver-delete: a saved pipeline can be deleted from the list', async ({ page }) => {
  await withSavedPipeline(page)
  await page.getByTestId('saver-load').hover()
  await page.getByTestId('saver-delete').click()
  await expect(page.getByTestId('saver-load')).toHaveCount(0)
})

test('pipeline.saver-download: a saved pipeline downloads as a .pipeline.json file', async ({ page }) => {
  await withSavedPipeline(page)
  await page.getByTestId('saver-load').hover()
  const download = page.waitForEvent('download')
  await page.getByTestId('saver-download').click()
  expect((await download).suggestedFilename()).toBe('My_trend.pipeline.json')
})

test.describe('touch device', () => {
  test.use({ hasTouch: true })

  test('pipeline.saver-touch: rename and delete buttons are tappable on a 390px screen without hovering', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await open(page, '/terminal/pipeline')
    await page.evaluate(() => {
      localStorage.setItem('kalmate-pipelines', JSON.stringify([
        { name: 'Alpha', data: JSON.stringify({ nodes: [], edges: [], counter: 0, autorun: true }), savedAt: new Date().toISOString() },
      ]))
    })
    await page.reload()
    await settle(page)
    await page.getByTestId('saver-toggle').click()
    await expect(page.getByTestId('saver-rename')).toBeVisible()
    await expect(page.getByTestId('saver-rename')).toHaveAccessibleName('Rename Alpha')
    await expect(page.getByTestId('saver-delete')).toHaveAccessibleName('Delete Alpha')
    await page.getByTestId('saver-rename').tap()
    await page.getByTestId('saver-rename-input').fill('Beta')
    await page.getByTestId('saver-rename-ok').tap()
    await expect(page.getByTestId('saver-load')).toHaveText('Beta')
    await page.getByTestId('saver-delete').tap()
    await expect(page.getByTestId('saver-load')).toHaveCount(0)
  })
})

test('pipeline.saver-keyboard: row buttons are keyboard reachable on desktop', async ({ page }) => {
  await open(page, '/terminal/pipeline')
  await page.evaluate(() => {
    localStorage.setItem('kalmate-pipelines', JSON.stringify([
      { name: 'Alpha', data: JSON.stringify({ nodes: [], edges: [], counter: 0, autorun: true }), savedAt: new Date().toISOString() },
    ]))
  })
  await page.reload()
  await settle(page)
  await page.getByTestId('saver-toggle').click()
  await page.getByTestId('saver-load').focus()
  await page.keyboard.press('Tab')
  await expect(page.getByTestId('saver-rename')).toBeFocused()
  await expect(page.getByTestId('saver-rename')).toHaveCSS('opacity', '1')
})

test('pipeline.undo: Ctrl+Z restores a node removed with Backspace', async ({ page }) => {
  await open(page, '/terminal/pipeline')
  await page.getByTestId('node-symbolInput').click()
  await expect(nodes(page)).toHaveCount(1)
  await nodes(page).first().click({ position: { x: 20, y: 10 } })
  await page.keyboard.press('Backspace')
  await expect(nodes(page)).toHaveCount(0)
  await page.keyboard.press('Control+z')
  await expect(nodes(page)).toHaveCount(1)
})

test('pipeline.i18n-legend: in Spanish the chart legend names the rebased output', async ({ page, baseURL }) => {
  await page.context().addCookies([{ name: 'kalmate-locale', value: 'es', url: baseURL! }])
  await open(page, '/terminal/pipeline')
  await loadTemplate(page, 'compare-two-assets')
  await expect(page.getByText('Serie rebasada').first()).toBeVisible()
})

test('pipeline.canvas-controls: zoom, fit, lock and tutorial buttons have accessible names', async ({ page }) => {
  await open(page, '/terminal/pipeline')
  await loadTemplate(page, 'price-and-trend')
  await expect(page.getByRole('button', { name: 'Zoom in' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Zoom out' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Fit view' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Lock canvas' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Show tutorial' })).toBeVisible()
})
