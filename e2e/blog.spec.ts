import { test, expect, open } from './support/fixtures'

test('blog.index: the blog lists every post with a link to it', async ({ page }) => {
  await open(page, '/blog')
  await expect(page.getByRole('heading', { level: 1, name: 'Blog' })).toBeVisible()
  await expect(page.locator('article')).toHaveCount(6)
  await expect(page.getByRole('link', { name: 'What Is a Financial Terminal and Why Do You Need One?' }).first()).toBeVisible()
})

test('blog.post: opening a post from the index shows the article and a link to the Pipeline editor', async ({ page }) => {
  await open(page, '/blog')
  await page.getByRole('link', { name: 'What Is a Financial Terminal and Why Do You Need One?' }).click()
  await expect(page).toHaveURL(/\/blog\/what-is-a-financial-terminal$/)
  await expect(page.getByRole('heading', { level: 1, name: 'What Is a Financial Terminal and Why Do You Need One?' }).first()).toBeVisible()
  await expect(page.getByTestId('blog-cta').getByRole('link', { name: 'Open the Pipeline editor' })).toHaveAttribute('href', '/terminal/pipeline')
})
