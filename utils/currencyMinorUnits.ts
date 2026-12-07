/**
 * Yahoo reports some listings in minor currency units (e.g. London pence as `GBp`).
 * Map those codes to their major currency and scale the price down to match.
 */
const MINOR_UNITS: Record<string, { currency: string; divisor: number }> = {
  GBp: { currency: 'GBP', divisor: 100 },
  GBX: { currency: 'GBP', divisor: 100 },
  ZAc: { currency: 'ZAR', divisor: 100 },
  ZAC: { currency: 'ZAR', divisor: 100 },
  ILA: { currency: 'ILS', divisor: 100 },
}

/** Returns the major currency code and the price in that currency. Codes that are not minor units pass through unchanged. */
export function toMajorCurrency(code: string | null | undefined, value: number): { currency: string | null | undefined; value: number } {
  const minor = code ? MINOR_UNITS[code] : undefined
  if (!minor) return { currency: code, value }
  return { currency: minor.currency, value: value / minor.divisor }
}
