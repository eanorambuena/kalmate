import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import {
  ALERTS_KEY, MAX_NOTES_LENGTH, PORTFOLIO_KEY, buildAlert, buildHolding, evaluateAlerts,
  normalizeSymbol, parseAlerts, parseHoldings, positiveNumber, readList, writeList,
} from '../utils/privateData.ts'

const NOW = '2026-12-04T00:00:00.000Z'

function fakeStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial))
  return {
    data,
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => { data.set(k, v) },
  }
}

const throwingStorage = {
  getItem: () => { throw new Error('SecurityError') },
  setItem: () => { throw new Error('QuotaExceededError') },
}

describe('symbol and number validation', () => {
  it('accepts exchange, index and currency symbols and uppercases them', () => {
    assert.equal(normalizeSymbol(' aapl '), 'AAPL')
    assert.equal(normalizeSymbol('brk.b'), 'BRK.B')
    assert.equal(normalizeSymbol('^GSPC'), '^GSPC')
    assert.equal(normalizeSymbol('EURUSD=X'), 'EURUSD=X')
    assert.equal(normalizeSymbol('BTC-USD'), 'BTC-USD')
    assert.equal(normalizeSymbol('A'.repeat(15)), 'A'.repeat(15))
  })

  it('rejects empty, overlong, spaced or markup-like symbols', () => {
    for (const bad of ['', '   ', 'A'.repeat(16), 'A B', '<script>', "AAPL'--", 'AAPL/../x', 42, null]) {
      assert.equal(normalizeSymbol(bad), null, String(bad))
    }
  })

  it('accepts only finite positive numbers, from numbers or numeric strings', () => {
    assert.equal(positiveNumber('3'), 3)
    assert.equal(positiveNumber('120.5'), 120.5)
    assert.equal(positiveNumber(0.0001), 0.0001)
    for (const bad of ['', ' ', 'abc', '0', '-1', 'Infinity', 'NaN', Number.NaN, Number.POSITIVE_INFINITY, null, undefined, true]) {
      assert.equal(positiveNumber(bad), null, String(bad))
    }
  })
})

describe('building holdings and alerts from input', () => {
  it('builds a holding with uppercased symbol and numeric fields', () => {
    const h = buildHolding({ symbol: 'nvda', shares: '3', avgPrice: '120.5' }, 'id-1', NOW)
    assert.deepEqual(h, { id: 'id-1', symbol: 'NVDA', shares: 3, avgPrice: 120.5, createdAt: NOW })
  })

  it('rejects invalid shares, prices, symbols and bad notes', () => {
    assert.equal(buildHolding({ symbol: 'AAPL', shares: 'abc', avgPrice: '1' }, 'x', NOW), null)
    assert.equal(buildHolding({ symbol: 'AAPL', shares: '1', avgPrice: '-5' }, 'x', NOW), null)
    assert.equal(buildHolding({ symbol: 'bad symbol', shares: '1', avgPrice: '1' }, 'x', NOW), null)
    assert.equal(buildHolding({ symbol: 'AAPL', shares: '1', avgPrice: '1', notes: 'n'.repeat(MAX_NOTES_LENGTH + 1) }, 'x', NOW), null)
    assert.equal(buildHolding({ symbol: 'AAPL', shares: '1', avgPrice: '1', notes: 12 }, 'x', NOW), null)
  })

  it('keeps notes at exactly the length limit', () => {
    const h = buildHolding({ symbol: 'AAPL', shares: '1', avgPrice: '1', notes: 'n'.repeat(MAX_NOTES_LENGTH) }, 'x', NOW)
    assert.equal(h?.notes?.length, MAX_NOTES_LENGTH)
  })

  it('builds an untriggered alert only for a known type and a positive target', () => {
    assert.deepEqual(buildAlert({ symbol: 'msft', type: 'above', targetPrice: '300' }, 'a', NOW), {
      id: 'a', symbol: 'MSFT', type: 'above', targetPrice: 300, triggered: false, createdAt: NOW,
    })
    assert.equal(buildAlert({ symbol: 'MSFT', type: 'sideways', targetPrice: '300' }, 'a', NOW), null)
    assert.equal(buildAlert({ symbol: 'MSFT', type: 'below', targetPrice: '0' }, 'a', NOW), null)
    assert.equal(buildAlert({ symbol: '', type: 'below', targetPrice: '5' }, 'a', NOW), null)
  })
})

describe('reading stored data', () => {
  it('drops malformed stored holdings instead of showing them', () => {
    const stored = [
      { id: 'ok', symbol: 'AAPL', shares: 10, avgPrice: 100, createdAt: NOW },
      { id: 'null-shares', symbol: 'AAPL', shares: null, avgPrice: 100, createdAt: NOW },
      { id: 'string-shares', symbol: 'AAPL', shares: 'abc', avgPrice: 100, createdAt: NOW },
      { id: 'bad-symbol', symbol: '<img>', shares: 1, avgPrice: 1, createdAt: NOW },
      { symbol: 'AAPL', shares: 1, avgPrice: 1, createdAt: NOW },
      'not-an-object',
      null,
    ]
    assert.deepEqual(parseHoldings(stored).map(h => h.id), ['ok'])
    assert.deepEqual(parseHoldings({ holdings: [] }), [])
  })

  it('keeps the triggered flag only when it is exactly true', () => {
    const base = { symbol: 'AAPL', type: 'above', targetPrice: 1, createdAt: NOW }
    const parsed = parseAlerts([
      { ...base, id: 'a', triggered: true },
      { ...base, id: 'b', triggered: 'yes' },
      { ...base, id: 'c' },
    ])
    assert.deepEqual(parsed.map(a => [a.id, a.triggered]), [['a', true], ['b', false], ['c', false]])
  })

  it('reads an empty list for missing, corrupt or inaccessible storage', () => {
    assert.deepEqual(readList(fakeStorage(), PORTFOLIO_KEY, parseHoldings), [])
    assert.deepEqual(readList(fakeStorage({ [PORTFOLIO_KEY]: '{not json' }), PORTFOLIO_KEY, parseHoldings), [])
    assert.deepEqual(readList(throwingStorage, PORTFOLIO_KEY, parseHoldings), [])
    assert.deepEqual(readList(null, PORTFOLIO_KEY, parseHoldings), [])
  })

  it('round-trips a list through a versioned key', () => {
    const storage = fakeStorage()
    const alerts = [buildAlert({ symbol: 'AAPL', type: 'below', targetPrice: '150' }, 'a1', NOW)!]
    assert.equal(writeList(storage, ALERTS_KEY, alerts), true)
    assert.ok(storage.data.has('kalmate.alerts.v1'))
    assert.deepEqual(readList(storage, ALERTS_KEY, parseAlerts), alerts)
  })

  it('reports a failed write instead of throwing', () => {
    assert.equal(writeList(throwingStorage, PORTFOLIO_KEY, []), false)
    assert.equal(writeList(null, PORTFOLIO_KEY, []), false)
  })
})

describe('checking alerts against prices', () => {
  const above = buildAlert({ symbol: 'AAPL', type: 'above', targetPrice: '200' }, 'up', NOW)!
  const below = buildAlert({ symbol: 'MSFT', type: 'below', targetPrice: '300' }, 'down', NOW)!

  it('fires above alerts at or over the target and below alerts at or under it', () => {
    const { alerts, results } = evaluateAlerts([above, below], { AAPL: 200, MSFT: 301 }, NOW)
    assert.deepEqual(results.map(r => [r.alert.id, r.triggered]), [['up', true], ['down', false]])
    assert.equal(alerts[0]!.triggered, true)
    assert.equal(alerts[0]!.lastChecked, NOW)
    assert.equal(alerts[1]!.triggered, false)
  })

  it('leaves alerts without a price untouched and skips alerts already triggered', () => {
    const fired = { ...above, id: 'fired', triggered: true }
    const { alerts, results } = evaluateAlerts([below, fired], { AAPL: 999 }, NOW)
    assert.deepEqual(results, [])
    assert.deepEqual(alerts, [below, fired])
  })

  it('ignores non-finite prices', () => {
    const { results } = evaluateAlerts([above], { AAPL: Number.NaN }, NOW)
    assert.deepEqual(results, [])
  })
})

describe('portfolio and alerts no longer go through the server', () => {
  const root = new URL('..', import.meta.url).pathname
  const sources = (dir: string): string[] => readdirSync(join(root, dir)).flatMap((f) => {
    const rel = join(dir, f)
    const p = join(root, rel)
    return statSync(p).isDirectory() ? sources(rel) : /\.(ts|vue|mjs)$/.test(f) ? [p] : []
  })

  it('the server store and its routes are gone', () => {
    assert.equal(existsSync(join(root, 'utils/store.ts')), false)
    assert.equal(existsSync(join(root, 'utils/alerts.ts')), false)
    assert.equal(existsSync(join(root, 'server/api/portfolio')), false)
    assert.equal(existsSync(join(root, 'server/api/alerts')), false)
  })

  it('no client code calls the removed CRUD or check endpoints', () => {
    for (const file of [...sources('components'), ...sources('composables'), ...sources('pages'), ...sources('layouts')]) {
      assert.doesNotMatch(readFileSync(file, 'utf8'), /\/api\/(portfolio|alerts)/, file)
    }
  })

  it('no code reads the KV binding any more', () => {
    for (const file of [...sources('utils'), ...sources('server')]) {
      assert.doesNotMatch(readFileSync(file, 'utf8'), /KALMATE_KV/, file)
    }
  })
})
