import { chromium, type FullConfig } from '@playwright/test'
import { mockApi } from './mock'

// The dev server compiles pages and optimizes dependencies lazily, and the first visit to a page that pulls in a
// new dependency can reload it mid-test. Visiting every route once up front (with the API mocked, so it is offline)
// makes the first real test as warm as the last, which removes the cold-start flakiness.
const ROUTES = [
  '/',
  '/terminal',
  '/terminal/stock/AAPL',
  '/terminal/screener',
  '/terminal/portfolio',
  '/terminal/alerts',
  '/terminal/pipeline',
  '/terminal/pricing',
  '/about',
  '/contact',
  '/terms',
  '/privacy',
  '/disclaimer',
  '/blog',
  '/blog/what-is-a-financial-terminal',
  '/warm-up-not-found',
]

export default async function globalSetup(config: FullConfig) {
  const baseURL = config.projects[0]!.use.baseURL!
  const browser = await chromium.launch()
  try {
    // Two passes: the second proves the first did not leave a pending dependency reload behind.
    for (let pass = 0; pass < 2; pass++) {
      const context = await browser.newContext({ baseURL })
      const page = await context.newPage()
      await mockApi(page)
      await page.addInitScript(() => localStorage.setItem('kalmate-pipeline-tutorial', 'done'))
      for (const route of ROUTES) {
        await page.goto(route)
        await page.waitForLoadState('networkidle')
        if (route === '/terminal/pipeline') {
          // Loads the chart and flow-node chunks that only a rendered pipeline needs.
          await page.getByTestId('template-price-and-trend').click()
          await page.locator('.vue-flow__node[data-id^="chartOutput-"] canvas').first().waitFor()
        }
      }
      await context.close()
    }
  } finally {
    await browser.close()
  }
}
