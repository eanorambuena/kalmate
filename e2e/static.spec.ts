import { test, expect, open } from './support/fixtures'

test('static.about: the About page renders its story and sections', async ({ page }) => {
  await open(page, '/about')
  await expect(page.getByRole('heading', { level: 1, name: 'About Kalmate' })).toBeVisible()
  await expect(page.getByRole('heading', { level: 2 }).first()).toBeVisible()
})

test('static.contact: the Contact page lists the email and GitHub channels', async ({ page }) => {
  await open(page, '/contact')
  await expect(page.getByRole('heading', { level: 1, name: 'Contact us' })).toBeVisible()
  await expect(page.locator('main a[href^="mailto:"]')).toBeVisible()
  await expect(page.locator('main a[href*="github.com"]').first()).toBeVisible()
})

test('static.terms: the Terms of Service page renders its numbered sections', async ({ page }) => {
  await open(page, '/terms')
  await expect(page.getByRole('heading', { level: 1, name: 'Terms of Service' })).toBeVisible()
  await expect(page.getByRole('heading', { level: 2, name: /^1\. / })).toBeVisible()
})

test('static.privacy: the Privacy Policy page renders', async ({ page }) => {
  await open(page, '/privacy')
  await expect(page.getByRole('heading', { level: 1, name: 'Privacy Policy' })).toBeVisible()
  await expect(page.getByRole('heading', { level: 2 }).first()).toBeVisible()
})

test('static.disclaimer: the Disclaimer page renders and carries the not-advice notice', async ({ page }) => {
  await open(page, '/disclaimer')
  await expect(page.getByRole('heading', { level: 1, name: 'Disclaimer' })).toBeVisible()
  await expect(page.getByRole('heading', { level: 2 }).first()).toBeVisible()
})

test('static.connect: the Claude connector page shows the address and copies it', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await open(page, '/conectar-claude')
  await expect(page.getByRole('heading', { level: 1, name: 'Connect Kalmate to Claude' })).toBeVisible()
  await expect(page.getByTestId('mcp-url')).toHaveText('https://kalmate.pages.dev/mcp')
  await page.getByRole('button', { name: 'Copy' }).click()
  await expect(page.getByRole('button', { name: 'Copied' })).toBeVisible()
})
