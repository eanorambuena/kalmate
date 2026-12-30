import type { QuoteData, HistoryData } from './types'
import { DataError } from './dataError.ts'

const BASE = 'https://query2.finance.yahoo.com'

const HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  Accept: 'application/json',
  'Accept-Language': 'en-US,en;q=0.9',
  Origin: 'https://finance.yahoo.com',
  Referer: 'https://finance.yahoo.com/',
}

const TIMEOUT_MS = 10_000

/** Upstream failures become DataError: 404 when Yahoo does not know the request, 502 otherwise. */
async function apiFetch(url: string) {
  let res: Response
  try {
    res = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(TIMEOUT_MS) })
  } catch (err) {
    const timedOut = (err as Error)?.name === 'TimeoutError'
    throw new DataError(502, timedOut ? 'Yahoo request timed out' : 'Yahoo request failed', !timedOut)
  }
  if (res.status === 404) throw new DataError(404, 'Not found on Yahoo')
  if (!res.ok) throw new DataError(502, `Yahoo API ${res.status}`, res.status === 429 || res.status >= 500)
  try {
    return await res.json()
  } catch {
    throw new DataError(502, 'Yahoo returned invalid JSON')
  }
}

/** Currency for a quote Yahoo returns without one: Chilean (.SN) listings trade in CLP, anything else stays unknown. */
export function inferCurrency(symbol: string): string | null {
  return /\.SN$/i.test(symbol) ? 'CLP' : null
}

export async function getQuote(symbol: string): Promise<QuoteData> {
  const data = await apiFetch(`${BASE}/v8/finance/chart/${encodeURIComponent(symbol)}?range=1d&interval=1d`)
  const result = data.chart?.result?.[0]
  const meta = result?.meta
  if (!meta) throw new DataError(404, `No quote data for ${symbol}`)

  const quote = result.indicators?.quote?.[0]
  const num = (v: unknown): number | undefined => (typeof v === 'number' && Number.isFinite(v) ? v : undefined)
  const lastOf = (arr: unknown): number | undefined => (Array.isArray(arr) ? num(arr[arr.length - 1]) : undefined)
  const price = num(meta.regularMarketPrice) ?? num(meta.previousClose)
  if (price === undefined) throw new DataError(404, `No quote data for ${symbol}`)
  const prev = num(meta.chartPreviousClose)
  // Change is only meaningful against a real previous close; never invent 0 or -100%.
  const change = prev ? price - prev : undefined
  return {
    // The caller matches rows by the symbol it asked for; Yahoo sometimes answers with an alias (USDEUR=X as EUR=X).
    symbol: symbol.toUpperCase(),
    shortName: meta.shortName ?? meta.longName ?? meta.symbol,
    longName: meta.longName ?? meta.symbol,
    regularMarketPrice: price,
    regularMarketChange: change ?? null,
    regularMarketChangePercent: change !== undefined ? (change / prev!) * 100 : null,
    regularMarketPreviousClose: prev ?? null,
    regularMarketOpen: lastOf(quote?.open),
    regularMarketDayHigh: lastOf(quote?.high),
    regularMarketDayLow: lastOf(quote?.low),
    regularMarketVolume: lastOf(quote?.volume),
    marketCap: num(meta.marketCap),
    fiftyTwoWeekHigh: num(meta.fiftyTwoWeekHigh),
    fiftyTwoWeekLow: num(meta.fiftyTwoWeekLow),
    currency: meta.currency ?? inferCurrency(meta.symbol ?? symbol),
    exchangeName: meta.exchangeName ?? '',
    quoteType: meta.instrumentType ?? 'EQUITY',
  }
}

const QUOTE_BATCH = 6
export const MAX_QUOTE_SYMBOLS = 40
/** Total retries shared by one getQuotes call (not per symbol), so subrequests stay bounded. */
const MAX_RETRIES = 5

/**
 * Quotes in batches of QUOTE_BATCH, so Yahoo is not hit with dozens of parallel calls.
 * A symbol that fails transiently is retried once, while the shared MAX_RETRIES budget lasts.
 */
export async function getQuotes(symbols: string[]): Promise<QuoteData[]> {
  let retries = MAX_RETRIES
  const failures: unknown[] = []
  const once = (s: string) => getQuote(s).catch((err) => {
    // Retry only transient failures, within a per-call budget that keeps subrequests bounded.
    if (retries <= 0 || !(err instanceof DataError && err.transient)) throw err
    retries--
    return getQuote(s)
  })
  const out: (QuoteData | null)[] = []
  for (let i = 0; i < symbols.length; i += QUOTE_BATCH) {
    const batch = symbols.slice(i, i + QUOTE_BATCH)
    out.push(...await Promise.all(batch.map(s => once(s).catch((err) => { failures.push(err); return null }))))
  }
  const found = out.filter((q): q is QuoteData => q !== null)
  if (symbols.length > 0 && found.length === 0) {
    const allUnknown = failures.every(e => e instanceof DataError && e.status === 404)
    throw allUnknown
      ? new DataError(404, 'No quotes found for these symbols')
      : new DataError(502, 'Yahoo returned no quotes', failures.some(e => e instanceof DataError && e.transient))
  }
  return found
}

function getPeriod1(range: string): Date {
  const now = new Date()
  const ms = (n: number) => n * 24 * 60 * 60 * 1000
  switch (range) {
    case '1d': return new Date(now.getTime() - ms(1))
    case '5d': return new Date(now.getTime() - ms(5))
    case '1mo': return new Date(now.getTime() - ms(30))
    case '3mo': return new Date(now.getTime() - ms(90))
    case '6mo': return new Date(now.getTime() - ms(180))
    case '1y': return new Date(now.getTime() - ms(365))
    case '5y': return new Date(now.getTime() - ms(1825))
    default: return new Date(now.getTime() - ms(30))
  }
}

export async function getHistory(
  symbol: string,
  range: '1d' | '5d' | '1mo' | '3mo' | '6mo' | '1y' | '5y' = '1mo',
  interval: '1m' | '5m' | '15m' | '1h' | '1d' = '1d',
): Promise<HistoryData[]> {
  const period1 = getPeriod1(range)
  const url = `${BASE}/v8/finance/chart/${encodeURIComponent(symbol)}?period1=${Math.floor(period1.getTime() / 1000)}&period2=${Math.floor(Date.now() / 1000)}&interval=${interval}`
  const data = await apiFetch(url)
  const result = data.chart?.result?.[0]
  if (!result) return []
  const timestamps: number[] = result.timestamp ?? []
  const quote = result.indicators?.quote?.[0]
  if (!quote) return []
  const ok = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
  const bars: HistoryData[] = []
  timestamps.forEach((t, i) => {
    const open = quote.open?.[i], high = quote.high?.[i], low = quote.low?.[i], close = quote.close?.[i]
    // A bar with any missing OHLC value would draw a wick to 0, so it is dropped.
    if (!ok(open) || !ok(high) || !ok(low) || !ok(close) || close <= 0) return
    // Yahoo sends some currency days whose close sits outside that day's own range (CLP, 2-3% off): a bad tick.
    if (symbol.endsWith('=X') && (close < low * 0.9999 || close > high * 1.0001)) return
    const volume = quote.volume?.[i]
    bars.push({ timestamp: t, open, high, low, close, volume: ok(volume) ? volume : 0 })
  })
  return bars
}

export async function searchTickers(query: string) {
  const data = await apiFetch(`${BASE}/v1/finance/search?q=${encodeURIComponent(query)}`)
  return data.quotes?.slice(0, 10) ?? []
}

export async function getNews(symbol?: string) {
  const query = symbol || 'stock market'
  const data = await apiFetch(`${BASE}/v1/finance/search?q=${encodeURIComponent(query)}`)
  return data.news?.slice(0, 10) ?? []
}

/** Stock splits for a symbol, oldest first. `ratio` is new shares per old share. */
export async function getSplits(symbol: string): Promise<{ date: string; ratio: number }[]> {
  const now = Math.floor(Date.now() / 1000)
  const data = await apiFetch(`${BASE}/v8/finance/chart/${encodeURIComponent(symbol)}?period1=0&period2=${now}&interval=3mo&events=split`)
  const splits: Record<string, { date: number; numerator: number; denominator: number }> = data.chart?.result?.[0]?.events?.splits ?? {}
  const out: { date: string; ratio: number }[] = []
  for (const s of Object.values(splits)) {
    const ratio = s.numerator / s.denominator
    if (!(ratio > 0) || !Number.isFinite(ratio) || !Number.isFinite(s.date)) continue
    out.push({ date: new Date(s.date * 1000).toISOString().slice(0, 10), ratio })
  }
  return out.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))
}
