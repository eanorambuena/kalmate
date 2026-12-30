import { test, expect, open } from './support/fixtures'

test('landing.sections: the landing page shows the hero, features, plans, FAQ and blog teasers', async ({ page }) => {
  await open(page, '/')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await expect(page.getByTestId('landing-reassurance')).toBeVisible()
  // The hero draws a real year of prices, described for assistive technology.
  await expect(page.getByRole('img', { name: /One year of Apple/ })).toBeVisible()
  await expect(page.getByText('It is not investment advice').first()).toBeVisible()
  await expect(page.getByRole('heading', { level: 3, name: 'Market Dashboard' })).toBeVisible()
  await expect(page.getByRole('heading', { level: 3, name: 'Visual Pipelines' })).toBeVisible()
  // The developer-facing tech-stack section is gone.
  await expect(page.getByText('Built for Performance')).toHaveCount(0)
  await expect(page.getByTestId('landing-plan-free')).toContainText('5 AI generations a day and 3 saved pipelines')
  await expect(page.getByTestId('landing-plan-pro')).toContainText('100 AI pipeline generations a day')
  await expect(page.getByTestId('landing-plan-free')).toBeVisible()
  await expect(page.getByTestId('landing-plan-pro')).toContainText('USD 9.99')
  await page.getByText('Will Kalmate tell me what to buy or sell?').click()
  await expect(page.getByText('It is not investment advice, and past behavior')).toBeVisible()
  await expect(page.locator('a[href^="/blog/"]').first()).toBeVisible()
})

test('landing.cta: the primary CTA opens sign-up; secondary links lead to the terminal, pipelines and a sample stock', async ({ page, api }) => {
  api.user = null
  await open(page, '/')
  await page.getByTestId('landing-primary-cta').click()
  await expect(page).toHaveURL(/\/login\?mode=register$/)
  await expect(page.getByTestId('account-heading')).toHaveText('Create your free account')
  await expect(page.getByTestId('account-benefits')).toBeVisible()

  const targets: Array<[string, RegExp]> = [
    ['Open the terminal', /\/terminal$/],
    ['Explore pipelines', /\/terminal\/pipeline$/],
    ['View a sample stock', /\/terminal\/stock\/AAPL$/],
  ]
  for (const [label, url] of targets) {
    await open(page, '/')
    await page.getByRole('link', { name: label }).first().click()
    await expect(page).toHaveURL(url)
  }
})
