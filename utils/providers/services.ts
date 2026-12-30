// Data services. Routes ask for market data and get the same shape whether it
// came from a cache or from the upstream API.
import * as yahoo from '../yahoo.ts'
import { universeFor, marketCapFrom, screenRows, SCREENER_DEFAULT_SORT, SCREENER_MAX_ROWS, type ScreenerRow, type ScreenerSortKey, type ScreenerSortDir } from '../screenerUniverse.ts'
import type { QuoteData } from '../types'
import { snapshotAt, reduceCompanyFacts, quarterEnds, type CompanyFacts, type FundamentalsSnapshot, type StockSplit } from '../fundamentals.ts'
import { SEC_CIKS } from '../secCiks.ts'
import { getStoredTicker, saveTicker, type D1Like } from '../tickerStore.ts'
import { d1Store, memoryStore, type Store } from './store.ts'
import { cached } from './cache.ts'
import { DataError } from '../dataError.ts'

export { DataError }

const MIN = 60_000
const WEEK_MS = 7 * 86_400_000
const SEC_HEADERS = { 'User-Agent': 'Kalmate/1.0 research-client', Accept: 'application/json' }
// One memory store per instance, shared by all requests. Used directly for
// short-lived data, and as the fallback when no D1 binding exists.
const sharedMemory = memoryStore()
// Entries shorter than this stay in memory: they change too often to be worth D1 writes.
const SHORT_TTL_MS = 5 * MIN

export interface Upstream {
  history: typeof yahoo.getHistory
  quote: typeof yahoo.getQuote
  quotes: typeof yahoo.getQuotes
  search: typeof yahoo.searchTickers
  news: typeof yahoo.getNews
  splits: typeof yahoo.getSplits
  fetch: typeof fetch
}

export interface ScreenerParams { q?: string, minPrice?: number, maxPrice?: number, sortBy?: ScreenerSortKey, sortDir?: ScreenerSortDir }
export interface ScreenerResult {
  rows: ScreenerRow[]
  /** True when some data is missing: a requested symbol had no quote, or market caps were not filled. */
  partial: boolean
  /** Requested symbols that had no quote. */
  missing: string[]
  /** True when more rows needed a market cap than MCAP_MAX_FILLS allows, so some market caps are null. */
  mcapPartial: boolean
}

export interface Services {
  history(symbol: string, range: string, interval: string): Promise<any>
  /** Daily closes of the last three months per symbol, oldest first. A symbol whose history fails is left out. */
  closes(symbols: string[]): Promise<Record<string, number[]>>
  quotes(symbols: string[]): Promise<any>
  search(query: string): Promise<any>
  news(symbol?: string): Promise<any>
  screener(params: ScreenerParams): Promise<ScreenerRow[]>
  /** The same screen as `screener`, plus the requested symbols that had no quote (`partial` when any are missing). */
  screenerResult(params: ScreenerParams): Promise<ScreenerResult>
  fundamentals(symbol: string, asOf: string): Promise<FundamentalsSnapshot & { symbol: string }>
  fundamentalsHistory(symbol: string): Promise<{
    symbol: string
    current: FundamentalsSnapshot
    points: { asOf: string; eps: number | null; bookValuePerShare: number | null; freeCashFlowPerShare: number | null }[]
  }>
}

const defaultUpstream: Upstream = {
  history: yahoo.getHistory,
  quote: yahoo.getQuote,
  quotes: yahoo.getQuotes,
  search: yahoo.searchTickers,
  news: yahoo.getNews,
  splits: yahoo.getSplits,
  fetch: (...args) => globalThis.fetch(...args),
}

/** Histories fetched at once by `closes`, so Yahoo does not get a burst. */
const CLOSES_BATCH = 6
export const MAX_CLOSES_SYMBOLS = 12

export function createServices(opts: { db?: D1Like | null, upstream?: Partial<Upstream> } = {}): Services {
  const db = opts.db ?? null
  const durable: Store = db ? d1Store(db) : sharedMemory
  const up: Upstream = { ...defaultUpstream, ...opts.upstream }
  const storeFor = (ttlMs: number): Store => (ttlMs < SHORT_TTL_MS ? sharedMemory : durable)

  /** Splits are optional: when they cannot be loaded, values are left unadjusted. */
  async function splitsFor(ticker: string): Promise<StockSplit[]> {
    try {
      return await cached(durable, `yahoo:splits:${ticker}`, { source: 'yahoo', ttlMs: WEEK_MS }, () => up.splits(ticker))
    } catch {
      return []
    }
  }

  async function cikFor(ticker: string): Promise<string | null> {
    const known = SEC_CIKS[ticker]
    if (known) return known
    const map = await cached(durable, 'sec:tickers', { source: 'sec', ttlMs: WEEK_MS }, async () => {
      const res = await up.fetch('https://www.sec.gov/files/company_tickers.json', { headers: SEC_HEADERS })
      if (!res.ok) throw new DataError(502, `SEC tickers HTTP ${res.status}`)
      const raw = await res.json() as Record<string, { cik_str: number, ticker: string }>
      const out: Record<string, string> = {}
      for (const v of Object.values(raw)) out[v.ticker.toUpperCase()] = String(v.cik_str).padStart(10, '0')
      return out
    })
    return map[ticker] ?? null
  }

  /** Resolves the ticker to its SEC CIK and loads its reduced company facts (cached for a week). */
  async function loadFacts(symbol: string): Promise<{ ticker: string, facts: CompanyFacts }> {
    const ticker = symbol.toUpperCase()
    const stored = await getStoredTicker(db, ticker)
    const cik = stored?.cik ?? await cikFor(ticker)
    if (!cik) throw new DataError(404, `No SEC filer for ${ticker} (US-listed companies only)`)
    if (!stored) await saveTicker(db, { symbol: ticker, cik, source: SEC_CIKS[ticker] ? 'sec-map' : 'sec-tickers' })
    const facts = await cached(durable, `sec:facts:v2:${cik}`, { source: 'sec', ttlMs: WEEK_MS }, async () => {
      const res = await up.fetch(`https://data.sec.gov/api/xbrl/companyfacts/CIK${cik}.json`, { headers: SEC_HEADERS })
      if (!res.ok) throw new DataError(502, `SEC facts HTTP ${res.status}`)
      return reduceCompanyFacts(await res.json() as CompanyFacts)
    })
    return { ticker, facts }
  }

  const MCAP_TIMEOUT_MS = 4000
  const MCAP_MAX_FILLS = 10
  const MCAP_CONCURRENCY = 3

  /** Share count for a symbol from SEC, cached a week; a failure is cached as null for an hour. */
  async function sharesFor(symbol: string): Promise<number | null> {
    const key = `mcap:shares:${symbol.toUpperCase()}`
    const hit = await durable.get<number | null>(key)
    if (hit && hit.expiresAt > Date.now()) return hit.value
    let shares: number | null = null
    let ttlMs = 60 * MIN
    let timer: ReturnType<typeof setTimeout> | undefined
    try {
      const timeout = new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error('SEC timeout')), MCAP_TIMEOUT_MS)
      })
      shares = await Promise.race([(async () => {
        const { facts } = await loadFacts(symbol)
        const today = new Date().toISOString().slice(0, 10)
        return snapshotAt(facts, today, await splitsFor(symbol)).shares
      })(), timeout])
      if (shares) ttlMs = WEEK_MS
    } catch { /* not an SEC filer, SEC slow or unavailable */ } finally {
      clearTimeout(timer)
    }
    await durable.put(key, shares, { source: 'sec', ttlMs }).catch(() => {})
    return shares
  }

  /**
   * Copies the rows and fills a missing marketCap from SEC share counts (0 when unknown).
   * Cached quote objects are never changed. At most MCAP_MAX_FILLS rows are looked up per
   * call, MCAP_CONCURRENCY at a time, to respect SEC and Workers limits. `skipped` counts
   * the rows that needed a market cap but were not looked up.
   */
  async function fillMarketCaps(list: QuoteData[]): Promise<{ rows: QuoteData[], skipped: number }> {
    const rows = list.map(q => ({ ...q }))
    const eligible = rows.filter(q => q && !q.marketCap && q.quoteType === 'EQUITY')
    const todo = eligible.slice(0, MCAP_MAX_FILLS)
    for (let i = 0; i < todo.length; i += MCAP_CONCURRENCY) {
      await Promise.all(todo.slice(i, i + MCAP_CONCURRENCY).map(async q => {
        q.marketCap = marketCapFrom(q.regularMarketPrice, await sharesFor(q.symbol))
      }))
    }
    return { rows, skipped: eligible.length - todo.length }
  }

  /** Single quote or list, copied with market caps filled. The input is not changed. */
  async function withMarketCaps<T extends QuoteData | QuoteData[]>(quotes: T): Promise<T> {
    if (Array.isArray(quotes)) return (await fillMarketCaps(quotes)).rows as T
    const [filled] = (await fillMarketCaps([quotes])).rows
    return filled as T
  }

  const self: Services = {
    history(symbol, range, interval) {
      const ttlMs = interval === '1d' ? 6 * 60 * MIN : 5 * MIN
      return cached(storeFor(ttlMs), `yahoo:history:${symbol}:${range}:${interval}${symbol.endsWith('=X') ? ':clean' : ''}`, { source: 'yahoo', ttlMs, maxBytes: 1_800_000 },
        () => up.history(symbol, range as any, interval as any))
    },

    async closes(symbols) {
      const list = [...new Set(symbols)]
      const out: Record<string, number[]> = {}
      let failure: unknown
      for (let i = 0; i < list.length; i += CLOSES_BATCH) {
        await Promise.all(list.slice(i, i + CLOSES_BATCH).map(async (symbol) => {
          try {
            const bars: { close: number }[] = await self.history(symbol, '3mo', '1d')
            out[symbol] = bars.map(b => b.close)
          } catch (err) {
            failure = err
          }
        }))
      }
      if (failure && Object.keys(out).length === 0) throw failure
      return out
    },

    async quotes(symbols) {
      const list = symbols.map(s => s.trim()).filter(Boolean).sort()
      const key = `yahoo:quotes:${list.join(',')}`
      return cached<any>(storeFor(MIN), key, { source: 'yahoo', ttlMs: MIN },
        () => list.length === 1 ? up.quote(list[0]!).then(withMarketCaps) : up.quotes(list))
    },

    search(query) {
      return cached(storeFor(10 * MIN), `yahoo:search:${query}`, { source: 'yahoo', ttlMs: 10 * MIN }, () => up.search(query))
    },

    news(symbol) {
      return cached(storeFor(5 * MIN), `yahoo:news:${symbol || 'all'}`, { source: 'yahoo', ttlMs: 5 * MIN }, () => up.news(symbol))
    },

    screenerResult(params) {
      // One normalized query for the cache key, the preset lookup and the search.
      const q = params.q?.trim().toLowerCase() || 'stock market'
      const { minPrice, maxPrice, sortBy = SCREENER_DEFAULT_SORT, sortDir = 'desc' } = params
      const key = `yahoo:screener:${JSON.stringify([q, minPrice, maxPrice, sortBy, sortDir])}`
      return cached<ScreenerResult>(storeFor(MIN), key, { source: 'yahoo', ttlMs: MIN }, async () => {
        const found = universeFor(q) ?? (await self.search(q))
          .filter((r: any) => r.quoteType === 'EQUITY')
          .map((r: any) => String(r.symbol ?? '').trim().toUpperCase())
          .filter(Boolean)
        const requested = [...new Set<string>(found)].slice(0, SCREENER_MAX_ROWS)
        if (requested.length === 0) return { rows: [], partial: false, missing: [], mcapPartial: false }

        // Yahoo "not found" for every symbol leaves nothing to show: an empty screen.
        // Outages (502) still fail the screen, since there is nothing to return.
        let raw: QuoteData[]
        try {
          const got = await self.quotes(requested) as QuoteData | QuoteData[]
          raw = (Array.isArray(got) ? got : [got]).filter(Boolean)
        } catch (err) {
          if (!(err instanceof DataError && err.status === 404)) throw err
          raw = []
        }
        // Nothing loaded is an empty screen, not a partial one: there is no "some missing" to report.
        if (raw.length === 0) return { rows: [], partial: false, missing: [], mcapPartial: false }

        const received = new Set(raw.map(item => String(item.symbol ?? '').toUpperCase()))
        const missing = requested.filter(s => !received.has(s))
        const filled = await fillMarketCaps(raw)
        // Unknown market caps are null, not 0, so they sort last.
        const withCaps: ScreenerRow[] = filled.rows.map(r => ({
          ...r,
          marketCap: typeof r.marketCap === 'number' && r.marketCap > 0 ? r.marketCap : null,
        }))
        const rows = screenRows(withCaps, { minPrice, maxPrice, sortBy, sortDir }).slice(0, SCREENER_MAX_ROWS)
        const mcapPartial = filled.skipped > 0
        return { rows, partial: missing.length > 0 || mcapPartial, missing, mcapPartial }
      })
    },

    async screener(params) {
      return (await self.screenerResult(params)).rows
    },

    async fundamentals(symbol, asOf) {
      const { ticker, facts } = await loadFacts(symbol)
      const splits = await splitsFor(ticker)
      return { symbol: ticker, ...snapshotAt(facts, asOf, splits) }
    },

    async fundamentalsHistory(symbol) {
      const { ticker, facts } = await loadFacts(symbol)
      const splits = await splitsFor(ticker)
      const today = new Date().toISOString().slice(0, 10)
      const points = quarterEnds(24, today).map(asOf => {
        const s = snapshotAt(facts, asOf, splits)
        return { asOf, eps: s.eps, bookValuePerShare: s.bookValuePerShare, freeCashFlowPerShare: s.freeCashFlowPerShare }
      })
      return { symbol: ticker, current: snapshotAt(facts, today, splits), points }
    },
  }
  return self
}
