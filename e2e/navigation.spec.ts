import { test, expect, open } from './support/fixtures'
import en from '../i18n/locales/en.ts'

test('nav.desktop: the header links navigate between the terminal sections and mark the active one', async ({ page }) => {
  await open(page, '/terminal')
  const nav = page.getByRole('navigation', { name: 'Main navigation' })
  const stops: Array<[string, RegExp]> = [
    ['Portfolio', /\/terminal\/portfolio$/],
    ['Screener', /\/terminal\/screener$/],
    ['Alerts', /\/terminal\/alerts$/],
    ['Pipeline', /\/terminal\/pipeline$/],
    ['Pricing', /\/terminal\/pricing$/],
    ['Market', /\/terminal$/],
  ]
  for (const [name, url] of stops) {
    await nav.getByRole('link', { name: new RegExp(`^${name}`) }).click()
    await expect(page).toHaveURL(url)
    await expect(nav.getByRole('link', { name: new RegExp(`^${name}`) })).toHaveAttribute('aria-current', 'page')
  }
})

test('nav.home-link: the logo returns to the landing page', async ({ page }) => {
  await open(page, '/terminal/screener')
  await page.getByRole('link', { name: 'Kalmate home' }).click()
  await expect(page).toHaveURL(/\/$/)
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
})

test('nav.keyboard: number keys jump between sections and ? opens the shortcuts help', async ({ page }) => {
  await open(page, '/terminal')
  await page.keyboard.press('2')
  await expect(page).toHaveURL(/\/terminal\/portfolio$/)
  await page.keyboard.press('4')
  await expect(page).toHaveURL(/\/terminal\/screener$/)
  await page.keyboard.press('3')
  await expect(page).toHaveURL(/\/terminal\/alerts$/)
  await page.keyboard.press('5')
  await expect(page).toHaveURL(/\/terminal\/pipeline$/)
  await page.keyboard.press('6')
  await expect(page).toHaveURL(/\/terminal\/pricing$/)
  await page.keyboard.press('7')
  await expect(page).toHaveURL(/\/blog$/)
  await open(page, '/terminal')
  await page.keyboard.press('1')
  await expect(page).toHaveURL(/\/terminal$/)
  await page.keyboard.press('?')
  // The overlay wrapper itself has no box; its dialog content does.
  await expect(page.locator('#kb-help-overlay').getByText(en.common.shortcuts.title)).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.locator('#kb-help-overlay')).toHaveCount(0)
})

test('nav.mobile-tabs: at 390px the bottom tab bar navigates and the desktop nav is hidden', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await open(page, '/terminal')
  await expect(page.getByRole('navigation', { name: 'Main navigation' })).toBeHidden()
  const tabs = page.getByRole('navigation', { name: 'Mobile navigation' })
  await expect(tabs).toBeVisible()
  await tabs.getByRole('link', { name: /Portfolio/ }).click()
  await expect(page).toHaveURL(/\/terminal\/portfolio$/)
  await expect(tabs.getByRole('link', { name: /Portfolio/ })).toHaveAttribute('aria-current', 'page')
  // Market is only active on its own page and on stock pages.
  await expect(tabs.getByRole('link', { name: /Market/ })).not.toHaveAttribute('aria-current', 'page')
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  expect(overflow).toBeLessThanOrEqual(0)
})

test('nav.mobile-menu: the hamburger opens a slide-out dialog with every link (current page marked) and the language switcher; Escape closes it', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await open(page, '/terminal')
  await page.getByTestId('menu-toggle').click()
  const panel = page.getByRole('dialog', { name: 'Mobile navigation' })
  await expect(panel.getByRole('navigation').getByRole('link')).toHaveCount(9)
  await expect(panel.getByRole('link', { name: /Market/ })).toHaveAttribute('aria-current', 'page')
  await expect(panel.getByRole('button', { name: 'Close menu' })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(panel).toHaveCount(0)
  await page.getByTestId('menu-toggle').click()
  await expect(panel.locator('select')).toBeVisible()
  await panel.getByRole('link', { name: /About/ }).click()
  await expect(page).toHaveURL(/\/about$/)
})

test('nav.drawer-focus-trap: Tab and Shift+Tab stay inside the open mobile drawer', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await open(page, '/terminal')
  await page.getByTestId('menu-toggle').click()
  const panel = page.getByTestId('mobile-drawer')
  await expect(page.getByTestId('drawer-close')).toBeFocused()
  await page.keyboard.press('Shift+Tab')
  expect(await panel.evaluate(el => el.contains(document.activeElement))).toBe(true)
  for (let i = 0; i < 12; i++) await page.keyboard.press('Tab')
  expect(await panel.evaluate(el => el.contains(document.activeElement))).toBe(true)
})

test('footer.links: the footer links reach the info and legal pages', async ({ page }) => {
  await open(page, '/terminal')
  const footer = page.getByRole('contentinfo')
  const links: Array<[string, RegExp]> = [
    ['About', /\/about$/],
    ['Contact', /\/contact$/],
    ['Blog', /\/blog$/],
    ['Privacy Policy', /\/privacy$/],
    ['Terms of Service', /\/terms$/],
    ['Disclaimer', /\/disclaimer$/],
  ]
  for (const [name, url] of links) {
    await open(page, '/terminal')
    await footer.getByRole('link', { name, exact: true }).click()
    await expect(page).toHaveURL(url)
  }
})

test('footer.fintual-modal: the Fintual referral button opens and closes its modal', async ({ page }) => {
  await open(page, '/terminal')
  await page.getByRole('button', { name: /Fintual/ }).click()
  const link = page.getByRole('link', { name: /Go to / })
  await expect(link).toHaveAttribute('href', /fintual\.cl/)
  await page.keyboard.press('Escape')
  await expect(link).toHaveCount(0)
})
