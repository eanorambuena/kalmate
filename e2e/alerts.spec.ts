import { test, expect, open } from './support/fixtures'
import { ALERTS_KEY, seedPrivateData, storedList } from './support/mock'

const base = { createdAt: '2026-01-01T00:00:00Z', triggered: false }

test('alerts.create: filling the form creates an alert in this browser', async ({ page, api }) => {
  await open(page, '/terminal/alerts')
  await expect(page.getByText('No alerts configured.')).toBeVisible()
  await page.locator('#alert-symbol').fill('AAPL')
  await page.getByRole('form').getByRole('combobox').selectOption('below')
  await page.getByPlaceholder('TARGET $').fill('150')
  await page.getByRole('button', { name: 'CREATE' }).click()
  await expect(page.getByText('Alert created')).toBeVisible()
  await expect(page.getByText('< $150.00')).toBeVisible()
  expect(await storedList(page, ALERTS_KEY)).toMatchObject([{ symbol: 'AAPL', type: 'below', targetPrice: 150, triggered: false }])
  expect(api.callsTo('/api/alerts')).toHaveLength(0)
})

test('alerts.validation: an incomplete form shows an error and stores nothing', async ({ page }) => {
  await open(page, '/terminal/alerts')
  await page.getByRole('button', { name: 'CREATE' }).click()
  await expect(page.getByText('Fill in symbol and target price')).toBeVisible()
  expect(await storedList(page, ALERTS_KEY)).toBeNull()
})

test('alerts.invalid: a negative target is rejected and stores nothing', async ({ page }) => {
  await open(page, '/terminal/alerts')
  // A zero target is caught by the "fill in" check (the number input yields 0, which is falsy).
  await page.locator('#alert-symbol').fill('AAPL')
  await page.getByPlaceholder('TARGET $').fill('-5')
  await page.getByRole('button', { name: 'CREATE' }).click()
  await expect(page.getByText('Check the symbol and enter a target price above zero')).toBeVisible()
  expect(await storedList(page, ALERTS_KEY)).toBeNull()
})

test('alerts.check: stored alerts are checked in the browser against batched quotes', async ({ page, api }) => {
  await seedPrivateData(page, { alerts: [{ ...base, id: 'a-check', symbol: 'AAPL', type: 'below', targetPrice: 1e9 }] })
  await open(page, '/terminal/alerts')
  await expect(page.getByText('TRIGGERED', { exact: true })).toBeVisible()
  expect(api.callsTo('/api/quote').some(c => c.query.symbols === 'AAPL')).toBe(true)
  expect(api.callsTo('/api/alerts/check')).toHaveLength(0)
  expect((await storedList(page, ALERTS_KEY))?.[0]).toMatchObject({ id: 'a-check', triggered: true })
})

test('alerts.delete: deleting an alert asks to confirm, then removes it', async ({ page }) => {
  // Above the mock price, so the poll leaves it armed and the confirm-to-delete flow applies.
  await seedPrivateData(page, { alerts: [{ ...base, id: 'a-seed-1', symbol: 'AAPL', type: 'above', targetPrice: 900 }] })
  await open(page, '/terminal/alerts')
  await expect(page.getByText('> $900.00')).toBeVisible()
  await page.getByTitle('Delete').click()
  await page.getByRole('button', { name: 'DEL' }).click()
  await expect(page.getByText('Alert deleted')).toBeVisible()
  await expect(page.getByText('> $900.00')).toHaveCount(0)
  expect(await storedList(page, ALERTS_KEY)).toEqual([])
})

test('alerts.rearm: a triggered alert can be re-armed', async ({ page }) => {
  await seedPrivateData(page, { alerts: [{ ...base, id: 'a-seed-2', symbol: 'MSFT', type: 'above', targetPrice: 300, triggered: true }] })
  await open(page, '/terminal/alerts')
  await expect(page.getByText('TRIGGERED', { exact: true })).toBeVisible()
  await page.getByTitle('Re-arm alert').click()
  await expect(page.getByText('Alert re-armed')).toBeVisible()
  expect((await storedList(page, ALERTS_KEY))?.[0]?.triggered).toBe(false)
})
