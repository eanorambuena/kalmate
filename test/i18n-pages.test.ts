import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import en from '../i18n/locales/en.ts'
import es from '../i18n/locales/es.ts'
import { PRIVACY_SECTIONS } from '../utils/privacy.ts'
import { fmtNumber, fmtFixed, intlLocale } from '../utils/format.ts'
import { formatValue } from '../utils/pipeline/values.ts'

const PAGES = [
  'pages/index.vue', 'pages/about.vue', 'pages/contact.vue', 'pages/conectar-claude.vue', 'pages/privacy.vue', 'pages/terms.vue', 'pages/disclaimer.vue',
  'pages/terminal/index.vue', 'pages/terminal/alerts.vue', 'pages/terminal/portfolio.vue', 'pages/terminal/pricing.vue',
  'pages/terminal/screener.vue',
]

test('every page sets its SEO through usePageSeo with title, description and keywords in all languages', () => {
  for (const f of PAGES) {
    const key = fs.readFileSync(f, 'utf8').match(/usePageSeo\('(\w+)'/)?.[1]
    assert.ok(key, `${f} does not call usePageSeo`)
    for (const [code, msgs] of [['en', en], ['es', es]] as const) {
      const seo = (msgs as any).seo[key!]
      assert.ok(seo, `${code}: seo.${key} missing`)
      for (const k of ['title', 'description', 'keywords']) assert.ok(seo[k]?.trim(), `${code}: seo.${key}.${k}`)
    }
  }
})

test('legal pages have every section in all languages', () => {
  for (const msgs of [en, es] as any[]) {
    assert.ok(msgs.legal.privacy.rights.p2.includes('{email}'))
    assert.ok(msgs.legal.terms.s8.p1.includes('{email}'))
    assert.ok(msgs.legal.disclaimer.s7.p1.includes('{email}'))
    assert.ok(msgs.legal.privacy.ads.p3.includes('{adSettings}'))
    for (const { key, before = [], items = [], after = [] } of PRIVACY_SECTIONS) {
      const section = msgs.legal.privacy[key]
      for (const text of ['h', ...before, ...after]) assert.ok(section[text], `privacy.${key}.${text}`)
      for (const item of items) assert.ok(section[item.key].t && (item.brand || section[item.key].b), `privacy.${key}.${item.key}`)
    }
  }
})

test('number formats follow the language', () => {
  assert.equal(intlLocale('es'), 'es-CL')
  assert.equal(fmtNumber(1234567.5, 'en', 2), '1,234,567.50')
  assert.equal(fmtNumber(1234567.5, 'es', 2), '1.234.567,50')
  assert.equal(fmtFixed(3.14159, 'es', 2), '3,14')
})

test('formatValue keeps en-US by default (stored text) and localizes only when asked', () => {
  assert.equal(formatValue(1234.5, 'price'), '1,234.50')
  assert.equal(formatValue(1234.5, 'price', 'es-CL'), '1.234,50')
})

test('number helpers return a dash for missing or non-finite values', () => {
  for (const bad of [null, undefined, NaN, Infinity, -Infinity]) {
    assert.equal(fmtNumber(bad, 'en', 2), '—')
    assert.equal(fmtFixed(bad, 'es', 2), '—')
  }
  assert.equal(fmtFixed(0, 'en', 2), '0.00')
})
