import { readFileSync, existsSync } from 'node:fs'
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'

const ROOT = new URL('..', import.meta.url).pathname
const read = (p: string) => readFileSync(`${ROOT}${p}`, 'utf-8')

describe('landing JSON-LD', () => {
  it('nuxt.config.ts writes ld+json bodies with innerHTML (unhead renders `children` as an attribute)', () => {
    const config = read('nuxt.config.ts')
    const ldBlocks = config.match(/type: 'application\/ld\+json',\n\s+\w+:/g) ?? []
    assert.equal(ldBlocks.length, 3)
    for (const block of ldBlocks) assert.match(block, /innerHTML:$/)
    assert.doesNotMatch(config, /children:\s*JSON\.stringify/)
  })

  it('keeps a single WebApplication block with operatingSystem "Web"', () => {
    const config = read('nuxt.config.ts')
    assert.equal((config.match(/'@type': 'WebApplication'/g) ?? []).length, 1)
    assert.match(config, /operatingSystem: 'Web'/)
    assert.match(config, /url: 'https:\/\/kalmate\.pages\.dev'/)
  })

  it('pages/index.vue does not emit JSON-LD through the children attribute', () => {
    const page = read('pages/index.vue')
    assert.doesNotMatch(page, /children:\s*JSON\.stringify/)
    assert.doesNotMatch(page, /application\/ld\+json/)
  })

  it('describes the app as Nuxt 4 everywhere', () => {
    assert.doesNotMatch(read('nuxt.config.ts'), /Nuxt 3/)
    assert.doesNotMatch(read('pages/index.vue'), /Nuxt 3/)
  })
})

describe('landing assets and markup', () => {
  it('ships the og-image referenced by the social meta tags', () => {
    assert.ok(existsSync(`${ROOT}public/og-image.png`))
    assert.match(read('nuxt.config.ts'), /og-image\.png/)
  })

  it('uses :style bindings, not a literal style attribute', () => {
    assert.doesNotMatch(read('pages/index.vue'), /(?<![:\w-])style="\{/)
  })

  it('gives every landing-layout page a #main target for the skip link', () => {
    assert.match(read('layouts/landing.vue'), /<div id="main"[^>]*>\s*<slot \/>/)
    assert.match(read('layouts/landing.vue'), /href="#main"/)
    assert.doesNotMatch(read('pages/index.vue'), /id="main"/)
  })

  it('keeps the H1 words separated by real whitespace', () => {
    assert.match(read('pages/index.vue'), /\{\{ i < titleWords\.length - 1 \? ' ' : '' \}\}/)
  })

  it('uses contrast-safe grey text in the footer and ad banner', () => {
    for (const file of ['components/AppFooter.vue', 'components/AdBanner.vue']) {
      const src = read(file)
      for (const low of ['#666', '#555', '#444']) assert.doesNotMatch(src, new RegExp(`text-\\[${low}\\]`), `${file} still uses ${low}`)
    }
  })

  it('marks the currency toggle buttons with aria-pressed and derives the footer year', () => {
    const footer = read('components/AppFooter.vue')
    assert.match(footer, /:aria-pressed="currency === 'CLP'"/)
    assert.match(footer, /:aria-pressed="currency === 'USD'"/)
    assert.match(footer, /new Date\(\)\.getFullYear\(\)/)
  })

  it('renders the mobile bottom nav with at most five items including "More"', () => {
    const header = read('components/Header.vue')
    const primary = header.match(/primary: true/g) ?? []
    assert.ok(primary.length <= 4, 'bottom nav keeps at most four primary links')
    assert.match(header, /\$t\('header\.more'\)/)
  })
})

describe('blog teasers', () => {
  it('the landing teaser sorts posts newest first using the shared helper', () => {
    assert.match(read('pages/index.vue'), /sortPostsByDateDesc\(/)
    assert.match(read('pages/blog/index.vue'), /sortPostsByDateDesc\(/)
  })

  it('"Read more" is not a second focusable link inside each card', () => {
    const page = read('pages/index.vue')
    assert.doesNotMatch(page, /<a :href="`\/blog\/\$\{post\.slug\}`" class="text-\[#00c853\]/)
  })
})
