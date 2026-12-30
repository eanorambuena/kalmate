import { test, expect, open } from './support/fixtures'

const base = { createdAt: '2026-01-01T00:00:00Z', triggered: false }

test('alerts.create: filling the form creates an alert', async ({ page, api }) => {
  await open(page, '/terminal/alerts')
  await expect(page.getByText('No alerts yet. Create one above to get notified when a price crosses your level.')).toBeVisible()
  await page.locator('#alert-symbol').fill('AAPL')
  await page.getByRole('form').getByRole('combobox').selectOption('below')
  await page.getByPlaceholder('Target price').fill('150')
  await page.getByRole('button', { name: 'Create', exact: true }).click()
  await expect(page.getByText('Alert created')).toBeVisible()
  await expect(page.getByText('< $150.00')).toBeVisible()
  expect(api.alerts).toMatchObject([{ symbol: 'AAPL', type: 'below', targetPrice: 150 }])
})

test('alerts.validation: an incomplete form shows an error and creates nothing', async ({ page, api }) => {
  await open(page, '/terminal/alerts')
  await page.getByRole('button', { name: 'Create', exact: true }).click()
  await expect(page.getByText('Fill in symbol and target price')).toBeVisible()
  expect(api.callsTo('/api/alerts').filter(c => c.method === 'POST')).toHaveLength(0)
})

test('alerts.delete: deleting an alert asks to confirm, then removes it', async ({ page, api }) => {
  api.alerts.push({ ...base, id: 'a-seed-1', symbol: 'AAPL', type: 'above', targetPrice: 200 })
  await open(page, '/terminal/alerts')
  await expect(page.getByText('> $200.00')).toBeVisible()
  await page.getByTitle('Delete').click()
  await page.getByRole('button', { name: 'DEL' }).click()
  await expect(page.getByText('Alert deleted')).toBeVisible()
  await expect(page.getByText('> $200.00')).toHaveCount(0)
  expect(api.alerts).toEqual([])
})

test('alerts.rearm: a triggered alert can be re-armed', async ({ page, api }) => {
  api.alerts.push({ ...base, id: 'a-seed-2', symbol: 'MSFT', type: 'above', targetPrice: 300, triggered: true })
  await open(page, '/terminal/alerts')
  await expect(page.getByText('Triggered', { exact: true })).toBeVisible()
  await page.getByTitle('Re-arm alert').click()
  await expect(page.getByText('Alert re-armed')).toBeVisible()
  expect(api.alerts[0]!.triggered).toBe(false)
})

test('alerts.notifications: the page says alerts run only while the tab is open and offers browser notifications', async ({ page }) => {
  // Headless Chromium reports "denied" up front, so stand in for a browser that has not asked yet.
  await page.addInitScript(() => {
    let state: NotificationPermission = 'default'
    const Fake = function () {} as unknown as typeof Notification
    Object.defineProperty(Fake, 'permission', { get: () => state })
    ;(Fake as any).requestPermission = async () => (state = 'granted')
    ;(window as any).Notification = Fake
  })
  await open(page, '/terminal/alerts')
  await expect(page.getByTestId('alerts-tab-note')).toContainText('only while this tab is open')
  await page.getByTestId('alerts-enable-notifications').click()
  await expect(page.getByText('Browser notifications are on.')).toBeVisible()
})
