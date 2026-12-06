import { test, expect, open } from './support/fixtures'
import { MOCK_PASSWORD } from './support/mock'

test('auth.login: a wrong password shows one error, the right one opens the portfolio', async ({ page, api }) => {
  api.user = null
  await open(page, '/login')
  await page.getByLabel('Username').fill('e2e-user')
  await page.getByLabel('Password').fill('wrong-password')
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
  await expect(page.getByRole('alert')).toHaveText('Wrong username or password')

  await page.getByLabel('Password').fill(MOCK_PASSWORD)
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
  await expect(page).toHaveURL(/\/terminal\/portfolio$/)
  await expect(page.getByTestId('account-indicator')).toContainText('e2e-user')
})

test('auth.register: creating an account signs the visitor in', async ({ page, api }) => {
  api.user = null
  await open(page, '/login')
  await page.getByText('New here? Create an account').click()
  await page.getByLabel('Username').fill('new-user')
  await page.getByLabel('Password').fill('a-long-password')
  await page.getByRole('button', { name: 'Create account', exact: true }).click()
  await expect(page).toHaveURL(/\/terminal\/portfolio$/)
  expect(api.user).toEqual({ username: 'new-user', plan: 'free' })
})

test('auth.gate: signed out, portfolio and alerts show a sign-in prompt and make no data calls', async ({ page, api }) => {
  api.user = null
  await open(page, '/terminal/portfolio')
  await expect(page.getByText('Sign in to save your portfolio')).toBeVisible()
  await expect(page.locator('#pos-symbol')).toHaveCount(0)
  expect(api.callsTo('/api/portfolio')).toHaveLength(0)

  await open(page, '/terminal/alerts')
  await expect(page.getByText('Sign in to save your alerts')).toBeVisible()
  await expect(page.locator('#alert-symbol')).toHaveCount(0)
  expect(api.callsTo('/api/alerts')).toHaveLength(0)
})

test('auth.sign-out: the header button ends the session and the portfolio asks to sign in again', async ({ page, api }) => {
  await open(page, '/terminal/portfolio')
  await expect(page.locator('#pos-symbol')).toBeVisible()
  await page.getByRole('button', { name: 'Sign out', exact: true }).click()
  await expect(page.getByText('Sign in to save your portfolio')).toBeVisible()
  expect(api.user).toBeNull()
})

test('auth.plan-locked: on a signed-in free account, activating Pro on pricing does not upgrade it', async ({ page }) => {
  await open(page, '/terminal/pricing')
  await page.getByTestId('upgrade').click()
  await expect(page.getByTestId('pricing-methods')).toBeVisible()
  await page.getByTestId('method-github').click()
  await expect(page.getByTestId('pricing-activate')).toBeVisible()
  await page.getByTestId('activate-pro').click()
  await expect(page.getByTestId('account-plan')).toHaveText('FREE')
  await open(page, '/terminal/pricing')
  await expect(page.getByTestId('plan-free')).toHaveAttribute('data-current', 'true')
  await expect(page.getByTestId('plan-pro')).toHaveAttribute('data-current', 'false')
})
