import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { safeRedirect } from '../composables/safeRedirect.ts'

const FALLBACK = '/terminal/portfolio'

describe('safeRedirect', () => {
  it('keeps same-site relative paths, including query and hash', () => {
    assert.equal(safeRedirect('/terminal/pricing'), '/terminal/pricing')
    assert.equal(safeRedirect('/terminal/stock/AAPL?tab=chart#top'), '/terminal/stock/AAPL?tab=chart#top')
  })

  it('falls back for absolute and protocol-relative URLs', () => {
    assert.equal(safeRedirect('https://evil.example/'), FALLBACK)
    assert.equal(safeRedirect('http://evil.example'), FALLBACK)
    assert.equal(safeRedirect('//evil.example'), FALLBACK)
    assert.equal(safeRedirect('javascript:alert(1)'), FALLBACK)
    assert.equal(safeRedirect('terminal/pricing'), FALLBACK)
  })

  it('falls back for backslash tricks and control characters', () => {
    assert.equal(safeRedirect('/\\evil.example'), FALLBACK)
    assert.equal(safeRedirect('/\\\\evil.example'), FALLBACK)
    assert.equal(safeRedirect('/terminal\\..\\x'), FALLBACK)
    assert.equal(safeRedirect('/a\nb'), FALLBACK)
    assert.equal(safeRedirect('/a\tb'), FALLBACK)
  })

  it('falls back for dot-segment and percent-encoded protocol-relative tricks', () => {
    assert.equal(safeRedirect('/.//evil.com'), FALLBACK)
    assert.equal(safeRedirect('/..//evil.com'), FALLBACK)
    assert.equal(safeRedirect('/%2e%2e//evil.com'), FALLBACK)
    assert.equal(safeRedirect('/%2e//evil.com'), FALLBACK)
    assert.equal(safeRedirect('/%2F%2Fevil.com'), FALLBACK)
    assert.equal(safeRedirect('/terminal/../..//evil.com'), FALLBACK)
    assert.equal(safeRedirect('/%5Cevil.com'), FALLBACK)
    assert.equal(safeRedirect('/%0Aevil.com'), FALLBACK)
    assert.equal(safeRedirect('/%E0%A4%A'), FALLBACK)
  })

  it('keeps ordinary paths that only contain dots or encoded text', () => {
    assert.equal(safeRedirect('/terminal/./pricing'), '/terminal/pricing')
    assert.equal(safeRedirect('/terminal/../terminal/pricing'), '/terminal/pricing')
    assert.equal(safeRedirect('/terminal/stock/BRK%2EB'), '/terminal/stock/BRK%2EB')
  })

  it('falls back for non-strings, empty and oversized values', () => {
    assert.equal(safeRedirect(undefined), FALLBACK)
    assert.equal(safeRedirect(null), FALLBACK)
    assert.equal(safeRedirect(['/terminal/pricing']), FALLBACK)
    assert.equal(safeRedirect(''), FALLBACK)
    assert.equal(safeRedirect('/' + 'a'.repeat(600)), FALLBACK)
  })

  it('uses the caller fallback when given one', () => {
    assert.equal(safeRedirect('https://evil.example', '/terminal/pricing'), '/terminal/pricing')
  })
})
