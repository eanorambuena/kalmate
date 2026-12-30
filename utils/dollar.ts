/**
 * The USD/CLP card: where today's price sits in the last year, how much it usually moves in a day,
 * and what April did in past years. It describes; it never says when to buy.
 */
import { tremorOf } from './tremor.ts'

export const DOLLAR_SYMBOLS = ['USDCLP=X', 'CLP=X']

/** Daily closes needed before "the last 12 months" is an honest label. */
const MIN_DAYS = 200

/**
 * Monthly averages of the Chilean "dólar observado" for March and April, in CLP,
 * from sii.cl/valores_y_fechas/dolar (checked 2026-12-30).
 */
export const MARCH_APRIL: readonly { year: number; march: number; april: number }[] = [
  { year: 2021, march: 726.37, april: 707.85 },
  { year: 2022, march: 799.19, april: 815.12 },
  { year: 2023, march: 809.5, april: 803.84 },
  { year: 2024, march: 967.93, april: 960.14 },
  { year: 2025, march: 932.55, april: 961.96 },
  { year: 2026, march: 909.89, april: 897.89 },
]

export const aprilChanges = () =>
  MARCH_APRIL.map(({ year, march, april }) => ({ year, change: (april / march - 1) * 100 }))

export interface DollarPosition {
  low: number
  high: number
  /** 0 at the low of the year, 1 at the high. */
  share: number
  /** Percent of the days that closed below today's price. */
  dearerThan: number
  /** Usual size of a daily move over the last month, in CLP; null when it cannot be told. */
  dailyMove: number | null
}

export function dollarPosition(closes: number[], price: number): DollarPosition | null {
  const year = closes.filter(v => Number.isFinite(v) && v > 0)
  if (year.length < MIN_DAYS || !(price > 0)) return null
  const low = Math.min(price, ...year)
  const high = Math.max(price, ...year)
  const usual = tremorOf(year)?.usual
  return {
    low,
    high,
    share: high > low ? (price - low) / (high - low) : 0.5,
    dearerThan: Math.round((year.filter(v => v < price).length / year.length) * 100),
    dailyMove: usual ? (usual / 100) * price : null,
  }
}
