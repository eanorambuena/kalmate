import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { buildSitemap, canonicalUrl, ROBOTS_TXT, PUBLIC_ROUTES } from '../utils/seo.ts'
import { blogPosts } from '../utils/blog.ts'
import en from '../i18n/locales/en/seo.ts'
import es from '../i18n/locales/es/seo.ts'

describe('seo utils', () => {
  it('canonicalUrl drops trailing slashes except on the root', () => {
    assert.equal(canonicalUrl('/'), 'https://kalmate.pages.dev/')
    assert.equal(canonicalUrl('/blog/'), 'https://kalmate.pages.dev/blog')
    assert.equal(canonicalUrl('terminal'), 'https://kalmate.pages.dev/terminal')
  })

  it('sitemap lists every public route and published post, never login or billing', () => {
    const xml = buildSitemap(blogPosts, new Date('2030-01-01'))
    for (const r of PUBLIC_ROUTES) assert.ok(xml.includes(`<loc>${canonicalUrl(r.path)}</loc>`), r.path)
    for (const p of blogPosts) assert.ok(xml.includes(`/blog/${p.slug}</loc>`), p.slug)
    assert.doesNotMatch(xml, /\/login|\/billing/)
  })

  it('sitemap leaves out future-dated posts', () => {
    const xml = buildSitemap([{ slug: 'later', date: '2099-01-01' }, { slug: 'now', date: '2020-01-01' }], new Date('2026-01-01'))
    assert.ok(xml.includes('/blog/now<'))
    assert.ok(!xml.includes('/blog/later'))
  })

  it('robots.txt points to the sitemap and blocks the API and billing returns', () => {
    assert.match(ROBOTS_TXT, /Sitemap: https:\/\/kalmate\.pages\.dev\/sitemap\.xml/)
    assert.match(ROBOTS_TXT, /Disallow: \/api\//)
    assert.match(ROBOTS_TXT, /Disallow: \/billing\//)
  })
})

describe('seo messages', () => {
  const pages = Object.keys(en).filter(k => !['site', 'breadcrumbs'].includes(k))
  for (const [code, L] of [['en', en], ['es', es]] as const) {
    const msgs = L as unknown as Record<string, Record<string, string>>
    it(`${code}: titles end with an escaped "| Kalmate" (a bare | is a vue-i18n plural separator)`, () => {
      for (const p of pages) {
        if (p === 'index') continue
        const title = msgs[p]!.title!
        assert.ok(title.endsWith("{'|'} Kalmate"), `${code} seo.${p}.title: ${title}`)
        assert.ok(!title.replace("{'|'}", '').includes('|'), `${code} seo.${p}.title has a bare |`)
      }
    })
    it(`${code}: titles and descriptions stay within search snippet lengths`, () => {
      for (const p of pages) {
        const v = msgs[p]!
        const title = v.title!.replace("{'|'}", '|').replace('{symbol}', 'AAPL')
        const desc = v.description!.replace("{'@'}", '@').replace('{symbol}', 'AAPL')
        assert.ok(title.length <= 66, `${code} seo.${p}.title is ${title.length} chars`)
        assert.ok(desc.length >= 70 && desc.length <= 175, `${code} seo.${p}.description is ${desc.length} chars`)
      }
    })
    it(`${code}: no real-time claims (quotes are delayed)`, () => {
      assert.doesNotMatch(JSON.stringify(L), /real-time|tiempo real/i)
    })
  }
})
