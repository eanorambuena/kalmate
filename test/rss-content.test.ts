import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

;(globalThis as any).defineEventHandler ??= (fn: any) => fn

describe('RSS feed content', () => {
  it('lists every blog post from utils/blog.ts with its title, date and link', async () => {
    const { blogPosts } = await import('../utils/blog.ts')
    const blog = (await import('../i18n/locales/en/blog.ts')).default as any
    const { buildRss } = await import('../server/api/rss.get.ts')
    const xml = buildRss()
    assert.equal((xml.match(/<item>/g) ?? []).length, blogPosts.length)
    for (const p of blogPosts) {
      assert.ok(xml.includes(`<link>https://kalmate.pages.dev/blog/${p.slug}</link>`), p.slug)
      assert.ok(xml.includes(new Date(`${p.date}T00:00:00Z`).toUTCString()), `${p.slug} date`)
      const title = blog.posts[p.slug].title.replace(/&/g, '&amp;').replace(/'/g, '&apos;')
      assert.ok(xml.includes(`<title>${title}</title>`), `${p.slug} title`)
    }
    // The newest post comes first.
    assert.ok(xml.indexOf('pipeline-nodes-reference') < xml.indexOf('build-diversified-portfolio'))
  })

  it('the site head advertises the feed', () => {
    const cfg = readFileSync(new URL('../nuxt.config.ts', import.meta.url), 'utf8')
    assert.match(cfg, /rel: 'alternate', type: 'application\/rss\+xml'.*href: '\/api\/rss'/)
  })
})
