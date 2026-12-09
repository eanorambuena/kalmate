import { intlLocale } from './format.ts'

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
 * Portfolio totals grouped by quote currency. Amounts in different currencies are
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
    if (g.totalCost === 0) continue
    const pnl = g.totalValue - g.totalCost
    out.push({ currency, ...g, pnl, pnlPercent: (pnl / g.totalCost) * 100 })
  }
  return out.sort((x, y) => (x.currency ?? '~').localeCompare(y.currency ?? '~'))
}

/** Formats an amount in the quote's own currency (CLP has no decimals). */
export function fmtMoney(v: number, currency: string, code?: string, signed = false): string {
  const digits = currency === 'CLP' ? 0 : 2
  try {
    return v.toLocaleString(intlLocale(code), {
      style: 'currency', currency, currencyDisplay: 'code',
      minimumFractionDigits: digits, maximumFractionDigits: digits,
      signDisplay: signed ? 'exceptZero' : 'auto',
    })
  } catch {
    return (signed && v > 0 ? '+' : '') + v.toFixed(digits) + ' ' + currency
  }
}
