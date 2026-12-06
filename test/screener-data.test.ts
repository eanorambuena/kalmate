import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { createServices, DataError } from '../utils/providers/services.ts'
import { SCREENER_UNIVERSES } from '../utils/screenerUniverse.ts'
import { SYMBOL_PATTERN } from '../server/utils/validate.ts'

// Quote fixture. quoteType 'ETF' keeps withMarketCaps from calling SEC during tests.
const quote = (symbol: string, fields: Record<string, unknown> = {}) => ({
  symbol,
  quoteType: 'ETF',
  currency: 'USD',
  regularMarketPrice: 10,
  regularMarketChangePercent: 0,
  marketCap: 1e9,
  ...fields,
})

// Each test uses its own search text and tickers: the screener cache is process-wide.
function svcFor(search: string[], quotes: (symbols: string[]) => Promise<any[]>) {
  const seen: string[][] = []
  const svc = createServices({ upstream: {
    search: (async () => search.map(symbol => ({ symbol, quoteType: 'EQUITY' }))) as any,
    quotes: (async (symbols: string[]) => { seen.push(symbols); return quotes(symbols) }) as any,
  } })
  return { svc, seen }
}

const byDefault = (symbols: string[]) => async (requested: string[]) => requested.map(s => quote(s))

describe('screener sorting', () => {
  it('sorts by change percent descending by default, numerically', async () => {
    const data: Record<string, number> = { SORTD1: -1, SORTD2: 5, SORTD3: 10 }
    const { svc } = svcFor(Object.keys(data), async req => req.map(s => quote(s, { regularMarketChangePercent: data[s] })))
    const out = await svc.screener({ q: 'sort-default' })
    assert.deepEqual(out.map((r: any) => r.symbol), ['SORTD3', 'SORTD2', 'SORTD1'])
  })

  it('puts rows without a change value last in both directions', async () => {
    const data: Record<string, number | null | undefined> = { NLA: 3, NLB: undefined, NLC: -2, NLD: null }
    const { svc } = svcFor(Object.keys(data), async req => req.map(s => quote(s, { regularMarketChangePercent: data[s] })))
    const desc = await svc.screener({ q: 'nulls-desc', sortDir: 'desc', sortBy: 'regularMarketChangePercent' })
    assert.deepEqual(desc.map((r: any) => r.symbol), ['NLA', 'NLC', 'NLB', 'NLD'])
    const asc = await svc.screener({ q: 'nulls-asc', sortDir: 'asc', sortBy: 'regularMarketChangePercent' })
    assert.deepEqual(asc.map((r: any) => r.symbol), ['NLC', 'NLA', 'NLB', 'NLD'])
  })

  it('treats an unknown market cap (0) as missing, last in both directions', async () => {
    const data: Record<string, number> = { MCA: 5e9, MCB: 0, MCC: 1e10 }
    const { svc } = svcFor(Object.keys(data), async req => req.map(s => quote(s, { marketCap: data[s] })))
    const desc = await svc.screener({ q: 'mcap-desc', sortBy: 'marketCap', sortDir: 'desc' })
    assert.deepEqual(desc.map((r: any) => r.symbol), ['MCC', 'MCA', 'MCB'])
    const asc = await svc.screener({ q: 'mcap-asc', sortBy: 'marketCap', sortDir: 'asc' })
    assert.deepEqual(asc.map((r: any) => r.symbol), ['MCA', 'MCC', 'MCB'])
  })
})

describe('screener filters', () => {
  it('drops rows without a usable price when a price bound is set', async () => {
    const data: Record<string, number | undefined> = { PFA: 5, PFB: undefined, PFC: 0 }
    const { svc } = svcFor(Object.keys(data), async req => req.map(s => quote(s, { regularMarketPrice: data[s] })))
    const out = await svc.screener({ q: 'price-missing', minPrice: 0, maxPrice: 100 })
    assert.deepEqual(out.map((r: any) => r.symbol), ['PFA'])
  })

  it('includes prices exactly on the min and max bounds', async () => {
    const data: Record<string, number> = { BNDLO: 10, BNDHI: 20, BNDOUT: 21 }
    const { svc } = svcFor(Object.keys(data), async req => req.map(s => quote(s, { regularMarketPrice: data[s] })))
    const out = await svc.screener({ q: 'bounds', minPrice: 10, maxPrice: 20 })
    assert.deepEqual(out.map((r: any) => r.symbol).sort(), ['BNDHI', 'BNDLO'])
  })
})

describe('screener upstream failures', () => {
  it('returns the available rows and lists the missing symbols when some quotes fail', async () => {
    const { svc } = svcFor(['PARTA', 'PARTB', 'PARTC'], async () => [quote('PARTA')])
    const out = await svc.screenerResult({ q: 'partial' })
    assert.deepEqual(out.rows.map((r: any) => r.symbol), ['PARTA'])
    assert.equal(out.partial, true)
    assert.deepEqual(out.missing, ['PARTB', 'PARTC'])
  })

  it('reports an all-unknown result (404) as an empty, non-partial-error screen', async () => {
    const { svc } = svcFor(['UNKA'], async () => { throw new DataError(404, 'No quotes found') })
    const out = await svc.screenerResult({ q: 'unknown' })
    assert.deepEqual(out.rows, [])
    assert.equal(out.partial, true)
    assert.deepEqual(out.missing, ['UNKA'])
  })

  it('still fails with 502 when Yahoo is down for every symbol', async () => {
    const { svc } = svcFor(['DOWNA', 'DOWNB'], async () => { throw new DataError(502, 'Yahoo returned no quotes', true) })
    await assert.rejects(svc.screenerResult({ q: 'down' }), (err: any) => err instanceof DataError && err.status === 502)
  })
})

describe('screener data bounds and caching', () => {
  it('serves a repeated load of the same screen from cache', async () => {
    const { svc, seen } = svcFor(['CACHA', 'CACHB'], byDefault([]))
    await svc.screenerResult({ q: 'cache-repeat' })
    await svc.screenerResult({ q: 'cache-repeat' })
    assert.equal(seen.length, 1)
  })

  it('requests each symbol once when search returns duplicates', async () => {
    const { svc, seen } = svcFor(['DUPA', 'DUPA', 'DUPB'], byDefault([]))
    const out = await svc.screener({ q: 'dupes' })
    assert.deepEqual(seen[0], ['DUPA', 'DUPB'])
    assert.equal(out.length, 2)
  })

  it('handles a search with a single equity result', async () => {
    const svc = createServices({ upstream: {
      search: (async () => [{ symbol: 'SINGLE', quoteType: 'EQUITY' }]) as any,
      quote: (async (s: string) => quote(s, { regularMarketChangePercent: 1 })) as any,
    } })
    const out = await svc.screener({ q: 'single-result' })
    assert.deepEqual(out.map((r: any) => r.symbol), ['SINGLE'])
  })

  it('requests and returns at most 30 symbols', async () => {
    const search = Array.from({ length: 50 }, (_, i) => `LIM${i}`)
    const { svc, seen } = svcFor(search, byDefault([]))
    const out = await svc.screener({ q: 'limit' })
    assert.ok(seen[0]!.length <= 30)
    assert.ok(out.length <= 30)
  })
})

describe('screener universe', () => {
  it('every curated symbol is a valid Yahoo symbol', () => {
    for (const list of Object.values(SCREENER_UNIVERSES)) {
      for (const s of list) assert.match(s, SYMBOL_PATTERN, s)
    }
  })
})
