import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  InputError, normalizeSymbol, requiredSymbol, optionalSymbol, symbolList, optionOf, numberIn,
  optionalText, pipelineQuery, singleString, isoDate, HISTORY_RANGES, PIPELINE_QUERY_MAX,
} from '../server/utils/validate.ts'

function codeOf(fn: () => unknown): string | undefined {
  try {
    fn()
  } catch (err) {
    assert.ok(err instanceof InputError, `expected InputError, got ${String(err)}`)
    return err.code
  }
  return undefined
}

describe('symbol validation', () => {
  it('uppercases and accepts Yahoo symbol shapes', () => {
    assert.equal(normalizeSymbol('aapl'), 'AAPL')
    assert.equal(normalizeSymbol(' btc-usd '), 'BTC-USD')
    assert.equal(normalizeSymbol('^gspc'), '^GSPC')
    assert.equal(normalizeSymbol('EURUSD=X'), 'EURUSD=X')
    assert.equal(normalizeSymbol('BRK.B'), 'BRK.B')
    assert.equal(normalizeSymbol('BSANTANDER.SN'), 'BSANTANDER.SN')
  })

  it('rejects empty, too long, and unsafe symbols with symbolInvalid', () => {
    for (const bad of ['', 'A/B', 'AB CD', '../etc', 'A?B=1', '<script>', 'ABCDEFGHIJKLMNOP']) {
      assert.equal(codeOf(() => normalizeSymbol(bad)), 'symbolInvalid', bad)
    }
  })

  it('requiredSymbol keeps the route message for a missing value', () => {
    assert.equal(codeOf(() => requiredSymbol(undefined)), 'symbolRequired')
    assert.equal(codeOf(() => requiredSymbol('   ')), 'symbolRequired')
    assert.equal(codeOf(() => requiredSymbol(undefined, 'symbolsRequired')), 'symbolsRequired')
    assert.equal(requiredSymbol('msft'), 'MSFT')
  })

  it('refuses arrays and objects (repeated query keys)', () => {
    assert.equal(codeOf(() => requiredSymbol(['AAPL', 'MSFT'])), 'paramInvalid')
    assert.equal(codeOf(() => optionalSymbol({ a: 1 })), 'paramInvalid')
  })

  it('optionalSymbol is undefined when blank', () => {
    assert.equal(optionalSymbol(undefined), undefined)
    assert.equal(optionalSymbol(''), undefined)
    assert.equal(optionalSymbol('nvda'), 'NVDA')
  })

  it('symbolList splits, trims, validates each entry and enforces the maximum', () => {
    assert.deepEqual(symbolList('aapl, msft,,', 5), ['AAPL', 'MSFT'])
    assert.equal(codeOf(() => symbolList(' , ', 5)), 'symbolsRequired')
    assert.equal(codeOf(() => symbolList(undefined, 5)), 'symbolsRequired')
    assert.equal(codeOf(() => symbolList('A,B,C', 2)), 'tooManySymbols')
    assert.equal(codeOf(() => symbolList('AAPL,bad$', 5)), 'symbolInvalid')
    assert.equal(codeOf(() => symbolList(['AAPL'], 5)), 'paramInvalid')
    const err = (() => { try { symbolList('A,B,C', 2) } catch (e) { return e } })() as InputError
    assert.deepEqual(err.params, { max: 2 })
  })
})

describe('option, number and text validation', () => {
  it('optionOf whitelists values and defaults when absent', () => {
    assert.equal(optionOf(undefined, 'range', HISTORY_RANGES), undefined)
    assert.equal(optionOf('', 'range', HISTORY_RANGES), undefined)
    assert.equal(optionOf('1y', 'range', HISTORY_RANGES), '1y')
    assert.equal(codeOf(() => optionOf('10y', 'range', HISTORY_RANGES)), 'optionInvalid')
    assert.equal(codeOf(() => optionOf(['1y'], 'range', HISTORY_RANGES)), 'paramInvalid')
  })

  it('numberIn accepts finite numbers inside the range only', () => {
    assert.equal(numberIn(undefined, 'predict', 1, 60), undefined)
    assert.equal(numberIn('15', 'predict', 1, 60), 15)
    assert.equal(codeOf(() => numberIn('0', 'predict', 1, 60)), 'numberInvalid')
    assert.equal(codeOf(() => numberIn('NaN', 'predict', 1, 60)), 'numberInvalid')
    assert.equal(codeOf(() => numberIn('Infinity', 'predict', 1, 60)), 'numberInvalid')
    assert.equal(codeOf(() => numberIn('-1', 'minPrice', 0, 100)), 'numberInvalid')
  })

  it('optionalText trims, enforces length and the required code', () => {
    assert.equal(optionalText('  apple ', 'q', 100), 'apple')
    assert.equal(optionalText('   ', 'q', 100), undefined)
    assert.equal(codeOf(() => optionalText('   ', 'q', 100, 'queryRequired')), 'queryRequired')
    assert.equal(codeOf(() => optionalText('x'.repeat(101), 'q', 100)), 'textTooLong')
    assert.equal(codeOf(() => optionalText(42, 'q', 100)), 'paramInvalid')
  })

  it('singleString passes absent values through and refuses non-strings', () => {
    assert.equal(singleString(undefined, 'x'), undefined)
    assert.equal(singleString('a', 'x'), 'a')
    assert.equal(codeOf(() => singleString(['a', 'b'], 'x')), 'paramInvalid')
  })
})

describe('pipeline request body', () => {
  it('accepts a non-empty string up to the limit', () => {
    assert.equal(pipelineQuery({ query: 'AAPL chart with SMA 20' }), 'AAPL chart with SMA 20')
    assert.equal(pipelineQuery({ query: 'x'.repeat(PIPELINE_QUERY_MAX) }).length, PIPELINE_QUERY_MAX)
  })

  it('rejects missing, empty, non-string and oversized queries', () => {
    assert.equal(codeOf(() => pipelineQuery(undefined)), 'describePipeline')
    assert.equal(codeOf(() => pipelineQuery(null)), 'describePipeline')
    assert.equal(codeOf(() => pipelineQuery({})), 'describePipeline')
    assert.equal(codeOf(() => pipelineQuery({ query: '   ' })), 'describePipeline')
    assert.equal(codeOf(() => pipelineQuery({ query: ['a'] })), 'describePipeline')
    assert.equal(codeOf(() => pipelineQuery({ query: 'x'.repeat(PIPELINE_QUERY_MAX + 1) })), 'queryTooLong')
  })
})

describe('isValidSymbol (client-side guard)', () => {
  it('accepts what normalizeSymbol accepts and rejects the rest', async () => {
    const { isValidSymbol } = await import('../utils/symbolPattern.ts')
    for (const s of ['AAPL', ' brk.b ', '^GSPC', 'EURUSD=X', 'BTC-USD']) {
      assert.equal(isValidSymbol(s), true, s)
      assert.doesNotThrow(() => normalizeSymbol(s))
    }
    for (const s of ['', '<x>', 'A B', 'TOOLONGSYMBOL1234', 'a/b']) {
      assert.equal(isValidSymbol(s), false, s)
    }
  })
})

describe('isoDate (fundamentals asOf)', () => {
  it('accepts YYYY-MM-DD and treats absent or blank as undefined', () => {
    assert.equal(isoDate('2024-05-01', 'asOf'), '2024-05-01')
    assert.equal(isoDate(undefined, 'asOf'), undefined)
    assert.equal(isoDate('', 'asOf'), undefined)
  })
  it('refuses other shapes with an InputError, which toHttpError maps to 400', () => {
    for (const v of ['2024-5-1', 'yesterday', '2024-13-45', '2024-05-01T00:00']) {
      assert.equal(codeOf(() => isoDate(v, 'asOf')), 'asOfFormat', v)
    }
    assert.equal(codeOf(() => isoDate(['2024-05-01'], 'asOf')), 'paramInvalid')
  })
})
