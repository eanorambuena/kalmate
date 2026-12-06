import { readFileSync } from 'fs'
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { PORTFOLIO_KEY, buildHolding, parseHoldings, readList, writeList } from '../utils/privateData.ts'

const PORTFOLIO_VUE = new URL('../components/PortfolioTable.vue', import.meta.url).pathname
const USE_PORTFOLIO = new URL('../composables/usePortfolio.ts', import.meta.url).pathname

type Mem = { getItem(k: string): string | null, setItem(k: string, v: string): void }

function memory(): Mem & { has(k: string): boolean } {
  const m = new Map<string, string>()
  return {
    getItem: k => m.get(k) ?? null,
    setItem: (k, v) => { m.set(k, v) },
    has: k => m.has(k),
  }
}

/** Mirrors usePortfolio.add/remove on a plain storage object. */
function portfolioStore(storage: Mem) {
  const list = () => readList(storage, PORTFOLIO_KEY, parseHoldings)
  return {
    list,
    add(input: Record<string, unknown>) {
      const h = buildHolding(input, `id-${list().length + 1}`, '2026-12-04T00:00:00.000Z')
      if (!h) return null
      return writeList(storage, PORTFOLIO_KEY, [...list(), h]) ? h : null
    },
    remove(id: string) {
      return writeList(storage, PORTFOLIO_KEY, list().filter(h => h.id !== id))
    },
  }
}

describe('portfolio in the browser', () => {
  it('adds and removes positions in this browser only', () => {
    const store = portfolioStore(memory())
    const aapl = store.add({ symbol: 'aapl', shares: '10', avgPrice: '100' })
    assert.ok(aapl)
    assert.equal(store.add({ symbol: 'MSFT', shares: '-1', avgPrice: '200' }), null)
    assert.deepEqual(store.list().map(h => h.symbol), ['AAPL'])
    assert.equal(store.remove(aapl.id), true)
    assert.deepEqual(store.list(), [])
  })

  it('writes nothing for an invalid holding', () => {
    const mem = memory()
    portfolioStore(mem).add({ symbol: 'AAPL', shares: 'abc', avgPrice: '1' })
    assert.equal(mem.has(PORTFOLIO_KEY), false)
  })

  it('PortfolioTable keeps holdings in the browser and saves only validated input', () => {
    const src = readFileSync(PORTFOLIO_VUE, 'utf8')
    assert.doesNotMatch(src, /\$fetch\('\/api\/portfolio/)
    assert.match(src, /usePortfolio\(\)/)
    assert.match(src, /normalizeSymbol\(newSymbol\.value\)/)
    assert.match(src, /positiveNumber\(newShares\.value\)/)
    assert.match(src, /portfolio\.invalid/)
  })

  it('a write from another tab is not overwritten by a stale copy', () => {
    const shared = memory()
    const tabA = portfolioStore(shared)
    const tabB = portfolioStore(shared)
    assert.ok(tabB.add({ symbol: 'MSFT', shares: '1', avgPrice: '300' }))
    assert.ok(tabA.add({ symbol: 'AAPL', shares: '2', avgPrice: '150' }))
    assert.deepEqual(tabA.list().map(h => h.symbol).sort(), ['AAPL', 'MSFT'])
  })

  it('usePortfolio reads and writes through the versioned key without fetch, re-reading before each write', () => {
    const src = readFileSync(USE_PORTFOLIO, 'utf8')
    assert.match(src, /PORTFOLIO_KEY/)
    assert.match(src, /readList\(storage, PORTFOLIO_KEY, parseHoldings\)/)
    assert.doesNotMatch(src, /\$fetch/)
  })
})
