export interface HoldingLike { symbol: string; shares: number; avgPrice: number }
export interface QuoteLike { regularMarketPrice?: number | null; currency?: string | null }

export interface CurrencyTotal {
  /** ISO code of the quotes in this group; null when the quote has no currency. */
  currency: string | null
  totalValue: number
  totalCost: number
  pnl: number
  /** Percent (5 = +5%). */
  pnlPercent: number
}

/**
 * Portfolio totals grouped by quote currency, in the order the holdings introduce them. Amounts in different currencies are
 * never added together: without an FX conversion a USD and a CLP total cannot be summed.
 * The average price is taken to be in the quote's currency.
 */
export function portfolioTotals(holdings: HoldingLike[], quotes: Record<string, QuoteLike | undefined>): CurrencyTotal[] {
  const groups = new Map<string | null, { totalValue: number; totalCost: number }>()
  for (const h of holdings) {
    const q = quotes[h.symbol]
    const price = q?.regularMarketPrice
    if (!q || typeof price !== 'number' || !Number.isFinite(price)) continue
    const cur = q.currency ?? null
    const g = groups.get(cur) ?? { totalValue: 0, totalCost: 0 }
    g.totalValue += h.shares * price
    g.totalCost += h.shares * h.avgPrice
    groups.set(cur, g)
  }
  const out: CurrencyTotal[] = []
  for (const [currency, g] of groups) {
    if (g.totalCost <= 0) continue
    const pnl = g.totalValue - g.totalCost
    out.push({ currency, ...g, pnl, pnlPercent: (pnl / g.totalCost) * 100 })
  }
  return out
}

/**
 * What the holdings of one currency would have been worth each day, from the closes they share. Holdings without
 * closes are left out, so the result is null when they are most of the value (its shape would mislead).
 */
export function portfolioHistory(
  holdings: HoldingLike[],
  quotes: Record<string, QuoteLike | undefined>,
  closes: Record<string, number[]>,
  currency: string | null,
): number[] | null {
  let total = 0
  let known = 0
  const series: { shares: number; closes: number[] }[] = []
  for (const h of holdings) {
    const quote = quotes[h.symbol]
    if (!quote || typeof quote.regularMarketPrice !== 'number' || (quote.currency ?? null) !== currency) continue
    const value = h.shares * quote.regularMarketPrice
    total += value
    const list = closes[h.symbol]
    if (!list || list.length < MIN_HISTORY) continue
    known += value
    // The live price stands for the last session, so the drawing ends on the total shown above it.
    series.push({ shares: h.shares, closes: [...list.slice(0, -1), quote.regularMarketPrice] })
  }
  if (!series.length || known < total * MOST) return null
  const days = Math.min(...series.map(s => s.closes.length))
  return Array.from({ length: days }, (_, i) => series.reduce((sum, s) => sum + s.shares * s.closes[s.closes.length - days + i]!, 0))
}
const MIN_HISTORY = 20
const MOST = 0.8
