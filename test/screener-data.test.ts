import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { createServices, DataError } from '../utils/providers/services.ts'
import { memoryStore } from '../utils/providers/store.ts'
import { cached } from '../utils/providers/cache.ts'
import { SCREENER_UNIVERSES, screenRows } from '../utils/screenerUniverse.ts'
import { getQuote } from '../utils/yahoo.ts'
import { SYMBOL_PATTERN } from '../server/utils/validate.ts'
import { screenerHeaders } from '../server/utils/screenerHeaders.ts'
import { httpErrorSpec } from '../server/utils/httpErrors.ts'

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

// SEC lookups fail fast in tests, so an EQUITY row without a market cap resolves to null.
const noSec = (async () => new Response('', { status: 500 })) as any

// Each test uses its own search text and tickers: the screener cache is process-wide.
function svcFor(search: string[], quotes: (symbols: string[]) => Promise<any[]>, upstream: Record<string, unknown> = {}) {
  const seen: string[][] = []
  const svc = createServices({ upstream: {
    search: (async () => search.map(symbol => ({ symbol, quoteType: 'EQUITY' }))) as any,
    quotes: (async (symbols: string[]) => { seen.push(symbols); return quotes(symbols) }) as any,
    // A one-symbol screen goes through upstream.quote, so it is served by the same fixture.
    quote: (async (symbol: string) => (await quotes([symbol]))[0]) as any,
    ...upstream,
  } as any })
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

  it('orders currency groups the same whatever the input order when counts tie', () => {
    const rows = [
      { symbol: 'CLPROW', currency: 'CLP', regularMarketPrice: 5, marketCap: 1e12 },
      { symbol: 'EURROW', currency: 'EUR', regularMarketPrice: 6, marketCap: 2e9 },
    ]
    const forward = screenRows(rows, { sortBy: 'marketCap', sortDir: 'desc' }).map(r => r.symbol)
    const reversed = screenRows([...rows].reverse(), { sortBy: 'marketCap', sortDir: 'desc' }).map(r => r.symbol)
    assert.deepEqual(forward, reversed)
    assert.deepEqual(forward, ['CLPROW', 'EURROW'])
  })

  it('breaks a count tie in favor of USD, then currency code, with unknown currency last', () => {
    const rows = [
      { symbol: 'NULLROW', currency: null, marketCap: 9e12 },
      { symbol: 'EURR', currency: 'EUR', marketCap: 1 },
      { symbol: 'USDR', currency: 'USD', marketCap: 1 },
      { symbol: 'CLPR', currency: 'CLP', marketCap: 1 },
    ]
    const out = screenRows(rows, { sortBy: 'marketCap', sortDir: 'desc' }).map(r => r.symbol)
    assert.deepEqual(out, ['USDR', 'CLPR', 'EURR', 'NULLROW'])
  })

  it('sorts market cap only within one currency: other currencies follow the USD rows', async () => {
    const data: Record<string, { currency: string, marketCap: number }> = {
      CURAAA: { currency: 'USD', marketCap: 5e9 },
      CURBBB: { currency: 'USD', marketCap: 1e10 },
      'CURSQM.SN': { currency: 'CLP', marketCap: 9e12 },
    }
    const { svc } = svcFor(Object.keys(data), async req => req.map(s => quote(s, data[s])))
    const desc = await svc.screener({ q: 'currency-desc', sortBy: 'marketCap', sortDir: 'desc' })
    assert.deepEqual(desc.map((r: any) => r.symbol), ['CURBBB', 'CURAAA', 'CURSQM.SN'])
    const asc = await svc.screener({ q: 'currency-asc', sortBy: 'marketCap', sortDir: 'asc' })
    assert.deepEqual(asc.map((r: any) => r.symbol), ['CURAAA', 'CURBBB', 'CURSQM.SN'])
  })
})

describe('screenRows edge values', () => {
  const row = (symbol: string, fields: Record<string, unknown>) => ({ symbol, currency: 'USD', ...fields })

  it('treats a price bound of 0 as a bound: a zero price is missing, not a match', () => {
    const rows = [row('ZERO', { regularMarketPrice: 0 }), row('POS', { regularMarketPrice: 1 })]
    assert.deepEqual(screenRows(rows, { minPrice: 0 }).map(r => r.symbol), ['POS'])
    assert.deepEqual(screenRows(rows, { maxPrice: 0 }).map(r => r.symbol), [])
  })

  it('drops NaN, Infinity, -Infinity and null prices when a bound is set', () => {
    const rows = [
      row('NANP', { regularMarketPrice: Number.NaN }),
      row('INFP', { regularMarketPrice: Number.POSITIVE_INFINITY }),
      row('NINFP', { regularMarketPrice: Number.NEGATIVE_INFINITY }),
      row('NULLP', { regularMarketPrice: null }),
      row('OKP', { regularMarketPrice: 7 }),
    ]
    assert.deepEqual(screenRows(rows, { minPrice: 0, maxPrice: 100 }).map(r => r.symbol), ['OKP'])
  })

  it('sorts NaN, Infinity and null sort values last in both directions', () => {
    const rows = [
      row('SNAN', { regularMarketChangePercent: Number.NaN }),
      row('SINF', { regularMarketChangePercent: Number.POSITIVE_INFINITY }),
      row('SNUL', { regularMarketChangePercent: null }),
      row('SVAL', { regularMarketChangePercent: 2 }),
    ]
    const desc = screenRows(rows, { sortBy: 'regularMarketChangePercent', sortDir: 'desc' })
    assert.deepEqual(desc.map(r => r.symbol), ['SVAL', 'SNAN', 'SINF', 'SNUL'])
    const asc = screenRows(rows, { sortBy: 'regularMarketChangePercent', sortDir: 'asc' })
    assert.deepEqual(asc.map(r => r.symbol), ['SVAL', 'SNAN', 'SINF', 'SNUL'])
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

  it('reports an all-unknown result (404) as an empty, non-partial screen', async () => {
    const { svc } = svcFor(['UNKA'], async () => { throw new DataError(404, 'No quotes found') })
    const out = await svc.screenerResult({ q: 'unknown' })
    assert.deepEqual(out.rows, [])
    assert.equal(out.partial, false)
    assert.deepEqual(out.missing, [])
  })

  it('still fails with 502 when Yahoo is down for every symbol', async () => {
    const { svc } = svcFor(['DOWNA', 'DOWNB'], async () => { throw new DataError(502, 'Yahoo returned no quotes', true) })
    await assert.rejects(svc.screenerResult({ q: 'down' }), (err: any) => err instanceof DataError && err.status === 502)
  })
})

describe('screener market caps', () => {
  it('marks an unfillable market cap as null, not 0, so the row sorts last', async () => {
    const { svc } = svcFor(['MCFA', 'MCFB'], async req => req.map(s => quote(s, {
      quoteType: s === 'MCFA' ? 'EQUITY' : 'ETF',
      marketCap: s === 'MCFB' ? 2e9 : undefined,
    })), { fetch: noSec })
    const out = await svc.screenerResult({ q: 'mcap-null', sortBy: 'marketCap', sortDir: 'desc' })
    assert.deepEqual(out.rows.map((r: any) => r.symbol), ['MCFB', 'MCFA'])
    assert.equal(out.rows[1]!.marketCap, null)
  })

  it('marks the response partial when market cap fills are skipped (more than 10 rows)', async () => {
    const search = Array.from({ length: 12 }, (_, i) => `MCSKIP${i}`)
    const { svc } = svcFor(search, async req => req.map(s => quote(s, { quoteType: 'EQUITY', marketCap: undefined })), { fetch: noSec })
    const out = await svc.screenerResult({ q: 'mcap-skip' })
    assert.equal(out.rows.length, 12)
    assert.equal(out.mcapPartial, true)
    assert.equal(out.partial, true)
    assert.deepEqual(out.missing, [])
  })

  it('does not change the cached quote objects it fills', async () => {
    const original = quote('MCMUT', { quoteType: 'EQUITY', marketCap: undefined, regularMarketPrice: 10 })
    const { svc } = svcFor(['MCMUT'], async () => [original], { fetch: noSec })
    await svc.screenerResult({ q: 'mcap-mutation' })
    assert.equal(original.marketCap, undefined)
  })

  it('clears the SEC timeout timer once the share count is known', async () => {
    const created: unknown[] = []
    const cleared = new Set<unknown>()
    const realSet = globalThis.setTimeout
    const realClear = globalThis.clearTimeout
    globalThis.setTimeout = ((fn: () => void, ms?: number, ...rest: unknown[]) => {
      const id = realSet(fn, ms, ...rest)
      if (ms === 4000) created.push(id)
      return id
    }) as typeof setTimeout
    globalThis.clearTimeout = ((id: any) => { cleared.add(id); return realClear(id) }) as typeof clearTimeout
    try {
      const { svc } = svcFor(['MCTMR'], async () => [quote('MCTMR', { quoteType: 'EQUITY', marketCap: undefined })], { fetch: noSec })
      await svc.screenerResult({ q: 'mcap-timer' })
    } finally {
      globalThis.setTimeout = realSet
      globalThis.clearTimeout = realClear
    }
    assert.ok(created.length > 0, 'the SEC race should start a timer')
    for (const id of created) assert.ok(cleared.has(id), 'every SEC timer is cleared')
  })
})

describe('screener data bounds and caching', () => {
  it('serves a repeated load of the same screen from cache', async () => {
    const { svc, seen } = svcFor(['CACHA', 'CACHB'], byDefault([]))
    const first = await svc.screenerResult({ q: 'cache-repeat' })
    const second = await svc.screenerResult({ q: 'cache-repeat' })
    assert.equal(seen.length, 1)
    assert.deepEqual(second, first)
  })

  it('shares one cache entry for queries that differ only by case and passes the normalized query to search', async () => {
    const queries: string[] = []
    const svc = createServices({ upstream: {
      search: (async (q: string) => { queries.push(q); return [{ symbol: 'NRMA', quoteType: 'EQUITY' }] }) as any,
      quote: (async (symbol: string) => quote(symbol)) as any,
      quotes: (async (symbols: string[]) => symbols.map(s => quote(s))) as any,
    } })
    await svc.screenerResult({ q: '  Normal Case Query ' })
    await svc.screenerResult({ q: 'normal case query' })
    assert.deepEqual(queries, ['normal case query'])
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

  it('requests and returns exactly 30 symbols when search returns 50', async () => {
    const search = Array.from({ length: 50 }, (_, i) => `LIM${i}`)
    const { svc, seen } = svcFor(search, byDefault([]))
    const out = await svc.screener({ q: 'limit' })
    assert.equal(seen[0]!.length, 30)
    assert.equal(out.length, 30)
  })
})

describe('screener cache bounds', () => {
  const opts = { source: 'test', ttlMs: 60_000 }

  it('keeps expired entries while under the cap, so stale fallbacks survive', async () => {
    const store = memoryStore()
    await store.put('expired-a', 1, { ...opts, ttlMs: -1 })
    await store.put('fresh-b', 2, opts)
    assert.equal((await store.get<number>('expired-a'))?.value, 1)
    assert.equal((await store.get<number>('fresh-b'))?.value, 2)
  })

  it('serves a stale entry when it expired and another key was written since', async () => {
    const store = memoryStore()
    await cached(store, 'stale-a', opts, async () => 'A-v1')
    await store.put('stale-a', 'A-v1', { ...opts, ttlMs: -1 })
    await cached(store, 'other-b', opts, async () => 'B-v1')
    const value = await cached(store, 'stale-a', opts, async () => { throw new Error('upstream down') })
    assert.equal(value, 'A-v1')
  })

  it('drops the oldest entries beyond maxEntries', async () => {
    const store = memoryStore({ maxEntries: 3 })
    for (let i = 1; i <= 5; i++) await store.put(`k${i}`, i, opts)
    assert.equal(await store.get('k1'), null)
    assert.equal(await store.get('k2'), null)
    assert.equal((await store.get<number>('k5'))?.value, 5)
    assert.equal((await store.get<number>('k3'))?.value, 3)
  })
})

describe('screener response headers', () => {
  it('sends no-store for a partial screen', () => {
    const h = screenerHeaders({ partial: true, missing: ['AAA'], mcapPartial: false })
    assert.equal(h['cache-control'], 'no-store')
    assert.equal(h['x-screener-partial'], 'true')
    assert.equal(h['x-screener-missing'], 'AAA')
  })

  it('allows a 60 second public cache only for a full screen', () => {
    const h = screenerHeaders({ partial: false, missing: [], mcapPartial: false })
    assert.equal(h['cache-control'], 'public, max-age=60')
    assert.equal(h['x-screener-partial'], undefined)
    assert.equal(h['x-screener-missing'], undefined)
  })

  it('reports skipped market cap fills in their own header', () => {
    const h = screenerHeaders({ partial: true, missing: [], mcapPartial: true })
    assert.equal(h['x-screener-mcap-partial'], 'true')
    assert.equal(h['cache-control'], 'no-store')
  })

  it('lists only symbols that match SYMBOL_PATTERN', () => {
    const h = screenerHeaders({ partial: true, missing: ['GOOD', 'bad symbol', 'ÑANDÚ', 'X\nY', 'BRK.B'], mcapPartial: false })
    assert.equal(h['x-screener-missing'], 'GOOD,BRK.B')
  })

  it('caps the length of the missing list at 200 characters, without cutting a symbol', () => {
    const missing = Array.from({ length: 100 }, (_, i) => `SYM${String(i).padStart(3, '0')}`)
    const value = screenerHeaders({ partial: true, missing, mcapPartial: false })['x-screener-missing']!
    assert.ok(value.length <= 200)
    for (const s of value.split(',')) assert.match(s, SYMBOL_PATTERN)
    assert.ok(value.startsWith('SYM000,SYM001'))
  })
})

describe('screener error mapping', () => {
  it('sends a generic message for unexpected errors and keeps the real one for logs', () => {
    const real = new Error('db password is hunter2 at /srv/internal')
    const spec = httpErrorSpec(real)
    assert.equal(spec.status, 500)
    assert.equal(spec.code, 'upstreamError')
    assert.ok(!JSON.stringify(spec.params).includes('hunter2'))
    assert.equal(spec.internal, real)
  })

  it('passes DataError messages through with their status', () => {
    const spec = httpErrorSpec(new DataError(502, 'Yahoo API 503'))
    assert.equal(spec.status, 502)
    assert.deepEqual(spec.params, { message: 'Yahoo API 503' })
    assert.equal(spec.internal, undefined)
  })
})

describe('quote currency', () => {
  const chart = (symbol: string, meta: Record<string, unknown>) => ({
    chart: { result: [{ meta: { symbol, regularMarketPrice: 100, ...meta }, indicators: { quote: [{}] } }] },
  })
  const withFetch = async (body: unknown, run: () => Promise<void>) => {
    const real = globalThis.fetch
    globalThis.fetch = (async () => new Response(JSON.stringify(body), { status: 200 })) as typeof fetch
    try { await run() } finally { globalThis.fetch = real }
  }

  it('infers CLP for a .SN quote that omits its currency', async () => {
    await withFetch(chart('SQM.SN', {}), async () => {
      assert.equal((await getQuote('SQM.SN')).currency, 'CLP')
    })
  })

  it('leaves the currency null for other quotes that omit it, instead of assuming USD', async () => {
    await withFetch(chart('XYZQ', {}), async () => {
      assert.equal((await getQuote('XYZQ')).currency, null)
    })
  })

  it('keeps the currency Yahoo reports', async () => {
    await withFetch(chart('AAPL', { currency: 'USD' }), async () => {
      assert.equal((await getQuote('AAPL')).currency, 'USD')
    })
  })

  it('screener rows carry their currency', async () => {
    const { svc } = svcFor(['CURROW', 'CURSN.SN'], async req => req.map(s => quote(s, { currency: s.endsWith('.SN') ? 'CLP' : 'USD' })))
    const out = await svc.screener({ q: 'currency-rows' })
    const bysymbol = Object.fromEntries(out.map((r: any) => [r.symbol, r.currency]))
    assert.deepEqual(bysymbol, { CURROW: 'USD', 'CURSN.SN': 'CLP' })
  })
})

describe('screener universe', () => {
  it('every curated symbol is a valid Yahoo symbol', () => {
    for (const list of Object.values(SCREENER_UNIVERSES)) {
      for (const s of list) assert.match(s, SYMBOL_PATTERN, s)
    }
  })
})
