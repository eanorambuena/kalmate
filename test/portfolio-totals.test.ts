import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { portfolioHistory, portfolioTotals } from '../utils/portfolio.ts'

describe('portfolioTotals', () => {
  const holdings = [
    { symbol: 'AAPL', shares: 10, avgPrice: 150 },
    { symbol: 'MSFT', shares: 2, avgPrice: 400 },
    { symbol: 'SQM-B.SN', shares: 100, avgPrice: 40_000 },
    { symbol: 'NOQUOTE', shares: 1, avgPrice: 1 },
  ]
  const quotes = {
    AAPL: { regularMarketPrice: 200, currency: 'USD' },
    MSFT: { regularMarketPrice: 300, currency: 'USD' },
    'SQM-B.SN': { regularMarketPrice: 44_000, currency: 'CLP' },
  }

  it('never adds USD and CLP amounts together', () => {
    const t = portfolioTotals(holdings, quotes)
    assert.deepEqual(t.map(g => g.currency), ['USD', 'CLP'])
    const usd = t.find(g => g.currency === 'USD')!
    assert.equal(usd.totalValue, 2600)
    assert.equal(usd.totalCost, 2300)
    assert.equal(usd.pnl, 300)
    assert.ok(Math.abs(usd.pnlPercent - (300 / 2300) * 100) < 1e-12)
    const clp = t.find(g => g.currency === 'CLP')!
    assert.equal(clp.totalValue, 4_400_000)
    assert.equal(clp.pnlPercent, 10)
  })

  it('skips holdings without a quote', () => {
    assert.deepEqual(portfolioTotals([{ symbol: 'X', shares: 1, avgPrice: 1 }], {}), [])
  })
})

describe('portfolioHistory', () => {
  const days = (n: number, from: number) => Array.from({ length: n }, (_, i) => from + i)
  const quotes = {
    AAPL: { regularMarketPrice: 200, currency: 'USD' },
    MSFT: { regularMarketPrice: 300, currency: 'USD' },
    'SQM-B.SN': { regularMarketPrice: 44_000, currency: 'CLP' },
  }
  const holdings = [
    { symbol: 'AAPL', shares: 10, avgPrice: 1 },
    { symbol: 'MSFT', shares: 2, avgPrice: 1 },
    { symbol: 'SQM-B.SN', shares: 100, avgPrice: 1 },
  ]

  it('adds what each holding was worth on the days they share and ends on the live total', () => {
    const out = portfolioHistory(holdings, quotes, { AAPL: days(30, 100), MSFT: days(25, 200) }, 'USD')!
    assert.equal(out.length, 25)
    assert.equal(out[0], 10 * 105 + 2 * 200)
    assert.equal(out[24], 10 * 200 + 2 * 300)
  })

  it('leaves out a small holding without history, but gives nothing when most of the value is missing', () => {
    assert.equal(portfolioHistory(holdings, quotes, { AAPL: days(30, 100) }, 'USD'), null)
    assert.equal(portfolioHistory([holdings[0]!, { symbol: 'MSFT', shares: 1, avgPrice: 1 }], quotes, { AAPL: days(30, 100) }, 'USD')!.length, 30)
    assert.equal(portfolioHistory(holdings, quotes, {}, 'USD'), null)
  })
})
