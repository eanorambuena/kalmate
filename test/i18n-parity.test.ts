// English and Spanish catalogs must have the same keys, and no Spanish value may silently stay in English.
// Only brands, tickers, technical acronyms, URLs, empty strings and pure symbols/numbers may match English.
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
const ES = flatten(es)

/**
 * Brands, tickers, technical terms and loan words that read the same in Spanish (matched per word, case-insensitive,
 * so "PIPELINE", "Pipeline | Kalmate" and "Google AdSense" all pass). Keep this list short.
 */
const ALLOWED_WORDS = new Set([
  'kalmate', 'kalman', 'pipeline', 'pro', 'fintual', 'buda', 'github', 'groq', 'yahoo', 'finance',
  'sma', 'ema', 'rsi', 'macd', 'z-score', 'p/e', 'p/b', 's&p', '500', 'nasdaq', 'ipsa', 'utm', 'rss', 'api',
  'clp', 'usd', 'uf', 'forex', 'crypto', 'bitcoin', 'ethereum', 'solana', 'dow', 'jones', 'nikkei', '225', 'usdt/usd',
  'normal', 'blog', 'terminal', 'tutorial', 'ticker', 'cookies', 'google', 'adsense',
])

/** Keys where the Spanish word is the normal word too (cognates / loan words). Keep short and justified. */
const ALLOWED_KEYS = new Set<string>([
  'node.chartAria', // "series" is also Spanish
  'chile.names.euro', // "Euro" is the same word in Spanish
])

/** True when a value may equal English without being a translation gap. */
function mayStayEnglish(value: string): boolean {
  if (value === '') return true
  if (/^[a-z]+:\/\//i.test(value) || /^(www\.|mailto:)/i.test(value)) return true // URLs
  const words = value.replace(/\{\w+\}/g, ' ').toLowerCase().split(/[\s|()+.,:/&]+/).filter(Boolean)
  if (words.every(w => ALLOWED_WORDS.has(w) || !/[a-z]{3,}/.test(w))) return true // brands, tickers, symbols, numbers
  return false
}

test('en and es have the same set of keys', () => {
  assert.deepEqual(Object.keys(ES).filter(k => !(k in EN)), [], 'keys only in es')
  assert.deepEqual(Object.keys(EN).filter(k => !(k in ES)), [], 'keys only in en')
})

test('es values use the same placeholders as en', () => {
  const ph = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map(m => m[1]).sort().join(',')
  for (const k of Object.keys(EN)) {
    if (!(k in ES)) continue
    assert.equal(ph(ES[k]!), ph(EN[k]!), k)
  }
})

test('no es value equals its en value unless allowlisted', () => {
  const stuck = Object.keys(EN).filter((k) => {
    const v = ES[k]
    if (v == null || v !== EN[k]) return false
    return !mayStayEnglish(v) && !ALLOWED_KEYS.has(k)
  })
  assert.deepEqual(stuck, [], `untranslated es values: ${stuck.join(', ')}`)
})
