import { test, expect, open } from './support/fixtures'

test('landing.sections: the landing page shows the hero, features and blog teasers', async ({ page }) => {
  await open(page, '/')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await expect(page.getByText('REAL-TIME MARKET DATA')).toBeVisible()
  await expect(page.getByRole('heading', { level: 3, name: 'Market Dashboard' })).toBeVisible()
  await expect(page.locator('a[href^="/blog/"]').first()).toBeVisible()
})

test('landing.cta: the hero buttons lead to the pipeline editor, the terminal, the blog and a sample stock', async ({ page }) => {
  const targets: Array<[string, RegExp]> = [
    ['TRY PIPELINES', /\/terminal\/pipeline$/],
    ['LAUNCH TERMINAL', /\/terminal$/],
    ['READ BLOG', /\/blog$/],
    ['Or view a sample', /\/terminal\/stock\/AAPL$/],
  ]
  for (const [label, url] of targets) {
    await open(page, '/')
    await page.getByRole('link', { name: label }).first().click()
    await expect(page).toHaveURL(url)
  }
})
