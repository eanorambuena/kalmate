// Completeness of the Spanish catalog: same keys as English and, apart from an explicit
// allowlist (brand names, tickers, acronyms), no value left in English.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import en from '../i18n/locales/en.ts'
import es from '../i18n/locales/es.ts'

function flatten(obj: any, prefix = ''): Record<string, string> {
  const out: Record<string, string> = {}
  for (const [k, v] of Object.entries(obj ?? {})) {
    const key = prefix ? `${prefix}.${k}` : k
    if (v && typeof v === 'object') Object.assign(out, flatten(v, key))
    else out[key] = String(v)
  }
  return out
}

const EN = flatten(en)

/** Values that legitimately read the same in every language: brands, tickers, acronyms, technical terms. */
const SAME_EVERYWHERE = new Set([
  'Kalman', 'Kalmate', 'Normal', 'Pipeline', 'pipeline', 'SMA', 'EMA', 'RSI', 'Z-Score', 'Forex', 'Crypto', 'USDT/USD',
  'Bitcoin', 'Ethereum', 'Solana', 'Dow Jones', 'Nikkei 225', 'S&P 500', 'Nasdaq', 'P/E', 'P/B', 'CLP', 'USD', 'UF',
  'Pro', 'PRO', 'Fintual', 'Buda', 'GitHub', 'Groq', 'Yahoo Finance', 'IPSA', 'UTM', 'RSS', 'API',
])

/**
 * Keys whose value is allowed to equal English in a given language (cognates and loan words that are the
 * normal word in that language). Keep this list short and justified; everything else must be translated.
 */
const COMMON_KEYS = [
  'footer.terminal', 'footer.legal', 'seo.pipeline.twTitle', 'saver.title', 'chart.log', 'blog.categories.tutorial',
  'nodes.symbolInput.fields.symbol', 'legal.privacy.s2.h', 'legal.privacy.s3.h',
  'common.shortcuts.screener', 'common.shortcuts.pipeline', 'common.shortcuts.blog', 'nav.pipeline', 'nav.blog', 'footer.blog', 'blog.title', 'seo.breadcrumbs.blog', 'editor.auto', // same word in Spanish
  'stock.ranges.1d.short', 'stock.ranges.5d.short', 'stock.ranges.1mo.short', 'stock.ranges.3mo.short', 'stock.ranges.6mo.short', // D/M abbreviations are shared
]
const ALLOW_KEYS: Record<'es', Set<string>> = {
  es: new Set([...COMMON_KEYS, 'node.chartAria', 'chile.names.euro', 'chile.names.bitcoin']), // "series", "Euro" and "Bitcoin" are also Spanish
}

function sameAsEnglish(code: 'es', L: Record<string, string>): string[] {
  return Object.keys(EN).filter((k) => {
    const v = L[k]
    if (v == null || v !== EN[k]) return false
    if (SAME_EVERYWHERE.has(v)) return false
    if (!/[A-Za-z]{3,}/.test(v.replace(/\{\w+\}/g, ''))) return false // numbers, symbols, placeholders
    return !ALLOW_KEYS[code].has(k)
  })
}

for (const [code, msgs] of [['es', es]] as const) {
  const L = flatten(msgs)

  test(`${code}: identical key set to English`, () => {
    assert.deepEqual(Object.keys(EN).filter(k => !(k in L)), [], `missing in ${code}`)
    assert.deepEqual(Object.keys(L).filter(k => !(k in EN)), [], `extra in ${code}`)
  })

  test(`${code}: no value is left in English (outside the allowlist)`, () => {
    assert.deepEqual(sameAsEnglish(code, L), [], `untranslated in ${code}`)
  })

  test(`${code}: known English product wording does not leak`, () => {
    const leaks = Object.entries(L).filter(([, v]) => /\bPrice Feed\b|\bPrice Series\b|\bNot enough history\b|\bBeat "no change"/.test(v)).map(([k]) => k)
    assert.deepEqual(leaks, [])
  })
}
