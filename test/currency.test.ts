import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { fmtPrice, currencyPrefix, priceDecimals, fmtCompactAmount } from '../utils/format.ts'
import { kalmanCurrency } from '../utils/kalmanAnalysis.ts'

describe('price formatting by quote currency', () => {
  it('uses 0 decimals for CLP and 2 otherwise', () => {
    assert.equal(priceDecimals('CLP'), 0)
    assert.equal(priceDecimals('USD'), 2)
    assert.equal(priceDecimals(null), 2)
  })
  it('prefixes by currency, not by locale guess', () => {
    assert.equal(currencyPrefix('CLP', 'en'), 'CLP ')
    assert.equal(currencyPrefix('EUR', 'en'), 'EUR ')
    assert.equal(currencyPrefix(null, 'en'), '')
  })
  it('formats prices in their own currency', () => {
    assert.equal(fmtPrice(1234.5, 'en', 'USD'), '$1,234.50')
    assert.equal(fmtPrice(1234.5, 'en', 'CLP'), 'CLP 1,235')
    assert.equal(fmtPrice(null, 'en', 'USD'), '-')
  })
  it('compacts market cap with T/B/M', () => {
    assert.equal(fmtCompactAmount(2.5e12, 'en', 'USD'), '$2.50T')
    assert.equal(fmtCompactAmount(3.2e9, 'en', 'USD'), '$3.20B')
    assert.equal(fmtCompactAmount(4e6, 'en', 'CLP'), 'CLP 4.00M')
  })
})

describe('kalmanCurrency', () => {
  it('prefers the quote currency', () => assert.equal(kalmanCurrency('SQM-B.SN', 'USD'), 'USD'))
  it('falls back to inference from the symbol', () => assert.equal(kalmanCurrency('SQM-B.SN'), 'CLP'))
  it('ignores malformed currency codes', () => assert.equal(kalmanCurrency('SQM-B.SN', 'xx'), 'CLP'))
})
