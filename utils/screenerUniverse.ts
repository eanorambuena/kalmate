/**
 * Fixed symbol lists for screener presets. Yahoo's free-text search returns
 * funds and ETFs for phrases like "stock market", so presets use curated lists.
 */
import type { QuoteData } from './types'

export const SCREENER_UNIVERSES: Record<string, string[]> = {
  'stock market': ['AAPL', 'MSFT', 'NVDA', 'AMZN', 'GOOGL', 'META', 'TSLA', 'BRK-B', 'JPM', 'V', 'UNH', 'XOM', 'JNJ', 'WMT', 'PG', 'MA', 'HD', 'CVX', 'KO', 'PEP', 'COST', 'BAC', 'NFLX', 'DIS', 'SQM', 'BCH', 'BSAC', 'ENIC'],
  'technology stocks': ['AAPL', 'MSFT', 'NVDA', 'GOOGL', 'META', 'AVGO', 'ORCL', 'CRM', 'AMD', 'ADBE', 'INTC', 'CSCO', 'QCOM', 'TXN', 'IBM', 'NOW'],
  'dividend stocks': ['KO', 'PEP', 'JNJ', 'PG', 'XOM', 'CVX', 'T', 'VZ', 'MO', 'PM', 'ABBV', 'MMM', 'O', 'IBM', 'BCH', 'ENIC'],
  'growth stocks': ['NVDA', 'TSLA', 'AMZN', 'META', 'NFLX', 'SHOP', 'CRWD', 'PLTR', 'SNOW', 'UBER', 'MELI', 'NOW', 'AMD', 'PANW'],
}

/** The curated list for a preset query, or null to fall back to search. */
export function universeFor(query: string): string[] | null {
  return SCREENER_UNIVERSES[query.trim().toLowerCase()] ?? null
}

/** Market cap from price and share count, when the quote lacks one. 0 means unknown. */
export function marketCapFrom(price: number | undefined, shares: number | null | undefined): number {
  return price && shares && shares > 0 ? price * shares : 0
}

export const SCREENER_SORT_KEYS = ['regularMarketChangePercent', 'regularMarketChange', 'regularMarketPrice', 'marketCap', 'regularMarketVolume'] as const
export const SCREENER_SORT_DIRS = ['asc', 'desc'] as const
export type ScreenerSortKey = (typeof SCREENER_SORT_KEYS)[number]
export type ScreenerSortDir = (typeof SCREENER_SORT_DIRS)[number]

/** A screener row. marketCap is null when it is unknown (never 0). */
export type ScreenerRow = Omit<QuoteData, 'marketCap'> & { marketCap: number | null }

/** Sort keys whose values are amounts in the quote's currency: compared only within one currency. */
const CURRENCY_KEYS: ReadonlySet<string> = new Set(['marketCap', 'regularMarketPrice', 'regularMarketChange'])

export const SCREENER_DEFAULT_SORT: ScreenerSortKey = 'regularMarketChangePercent'
/** Upper bound on rows returned and symbols requested for one screen. */
export const SCREENER_MAX_ROWS = 30

export interface ScreenFilter {
  minPrice?: number
  maxPrice?: number
  sortBy?: ScreenerSortKey
  sortDir?: ScreenerSortDir
}

/** A finite number, or null for missing, NaN and infinite values. */
function finiteOrNull(v: unknown): number | null {
  return typeof v === 'number' && Number.isFinite(v) ? v : null
}

/** Price as a positive number. Yahoo answers 0 when it has no price, so 0 counts as missing. */
function priceOf(row: Record<string, any>): number | null {
  const p = finiteOrNull(row.regularMarketPrice)
  return p !== null && p > 0 ? p : null
}

/** The sort value of a row. A market cap of 0 or less means "unknown" (see marketCapFrom). */
function sortValue(row: Record<string, any>, key: ScreenerSortKey): number | null {
  const v = finiteOrNull(row[key])
  if (key === 'marketCap' && v !== null && v <= 0) return null
  return v
}

/**
 * The currency whose rows lead a currency-denominated sort: the most common one among
 * the rows. Ties go to USD, then to the alphabetically first code, so the result does
 * not depend on input order.
 */
function leadingCurrency(rows: Record<string, any>[]): string {
  const counts = new Map<string, number>()
  for (const row of rows) {
    if (typeof row.currency === 'string') counts.set(row.currency, (counts.get(row.currency) ?? 0) + 1)
  }
  const ranked = [...counts].sort(([a, na], [b, nb]) => {
    if (na !== nb) return nb - na
    if (a === 'USD' || b === 'USD') return a === 'USD' ? -1 : 1
    return a < b ? -1 : a > b ? 1 : 0
  })
  return ranked[0]?.[0] ?? 'USD'
}

/**
 * Filters rows by price (inclusive bounds; rows without a usable price are dropped
 * when a bound is set) and sorts them. Rows with no value for the sort key go last
 * in both directions. Ties keep their input order.
 *
 * For currency-denominated keys (market cap, price, change) rows are grouped first:
 * the leading currency, then other currencies by code, then rows without a currency.
 * Amounts in different currencies are never compared with each other.
 */
export function screenRows<T extends Record<string, any>>(rows: T[], filter: ScreenFilter): T[] {
  const { minPrice, maxPrice } = filter
  const key: ScreenerSortKey = filter.sortBy ?? SCREENER_DEFAULT_SORT
  const dir = filter.sortDir === 'asc' ? 1 : -1
  const kept = rows.filter(row => {
    if (minPrice === undefined && maxPrice === undefined) return true
    const p = priceOf(row)
    if (p === null) return false
    if (minPrice !== undefined && p < minPrice) return false
    if (maxPrice !== undefined && p > maxPrice) return false
    return true
  })
  const lead = CURRENCY_KEYS.has(key) ? leadingCurrency(kept) : null
  const groupOf = (row: Record<string, any>): { rank: number, code: string } => {
    if (lead === null) return { rank: 0, code: '' }
    if (typeof row.currency !== 'string') return { rank: 2, code: '' }
    return row.currency === lead ? { rank: 0, code: '' } : { rank: 1, code: row.currency }
  }
  return kept
    .map((row, i) => ({ row, i, v: sortValue(row, key), g: groupOf(row) }))
    .sort((a, b) => {
      if (a.g.rank !== b.g.rank) return a.g.rank - b.g.rank
      if (a.g.code !== b.g.code) return a.g.code < b.g.code ? -1 : 1
      if (a.v === null || b.v === null) {
        if (a.v === b.v) return a.i - b.i
        return a.v === null ? 1 : -1
      }
      if (a.v !== b.v) return (a.v - b.v) * dir
      return a.i - b.i
    })
    .map(x => x.row)
}
