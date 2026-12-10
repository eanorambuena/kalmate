import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { apiCacheControl } from '../server/utils/apiCacheHeaders.ts'

describe('apiCacheControl', () => {
  it('caches successful public market-data GETs', () => {
    assert.match(apiCacheControl('GET', '/api/quote?symbols=AAPL', 200)!, /^public, max-age=15/)
    assert.match(apiCacheControl('GET', '/api/fundamentals/history?symbol=AAPL', 200)!, /max-age=600/)
  })

  it('never caches errors, non-GETs, or responses that set their own header', () => {
    assert.equal(apiCacheControl('GET', '/api/quote', 502), null)
    assert.equal(apiCacheControl('POST', '/api/quote', 200), null)
    assert.equal(apiCacheControl('GET', '/api/screener', 200, 'no-store'), null)
  })

  it('never caches per-account endpoints', () => {
    for (const p of ['/api/alerts', '/api/portfolio', '/api/auth/me', '/api/pipeline', '/api/billing/checkout']) {
      assert.equal(apiCacheControl('GET', p, 200), null, p)
    }
  })
})

describe('static asset headers', () => {
  it('marks hashed build assets immutable', () => {
    const headers = readFileSync(new URL('../public/_headers', import.meta.url), 'utf8')
    assert.match(headers, /\/_nuxt\/\*\n\s+Cache-Control: public, max-age=31536000, immutable/)
  })
})
