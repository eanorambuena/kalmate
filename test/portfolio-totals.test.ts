import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { portfolioTotals, fmtMoney } from '../utils/portfolio.ts'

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
    assert.deepEqual(t.map(g => g.currency), ['CLP', 'USD'])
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

describe('fmtMoney', () => {
  it('uses no decimals for CLP and two for USD', () => {
    assert.equal(fmtMoney(1234.56, 'CLP', 'en').replace(/\s/g, ' '), 'CLP 1,235')
    assert.equal(fmtMoney(1234.5, 'USD', 'en').replace(/\s/g, ' '), 'USD 1,234.50')
    assert.match(fmtMoney(5, 'USD', 'en', true), /^\+/)
  })
})
