// Locale-aware number and date formatting for display text.
// Anything parsed back or stored as data must keep using fixed formats (toFixed, ISO dates).

/** Intl locale tag used for each app language. Spanish uses es-CL (Latin American grouping, and Kalmate's CLP audience). */
const INTL: Record<string, string> = { en: 'en-US', es: 'es-CL' }

export function intlLocale(code?: string): string {
  return INTL[code ?? 'en'] ?? 'en-US'
}

const NONE = '—'
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)

export function fmtNumber(v: number | null | undefined, code: string | undefined, min = 0, max = min): string {
  if (!isNum(v)) return NONE
  return v.toLocaleString(intlLocale(code), { minimumFractionDigits: min, maximumFractionDigits: max })
}

/**
 * Signed change for display: "-" for negative, "+" for positive. The sign follows the rounded value,
 * so a tiny change like -0.001 shows "0.00" rather than "-0.00".
 */
export function fmtSigned(v: number | null | undefined, code: string | undefined, min = 0, max = min): string {
  if (!isNum(v)) return NONE
  const rounded = Number(Math.abs(v).toFixed(max))
  if (rounded === 0) return fmtNumber(0, code, min, max)
  return (v < 0 ? '-' : '+') + fmtNumber(rounded, code, min, max)
}

/** Fixed number of decimals, like toFixed() but with the locale's separators. */
export function fmtFixed(v: number | null | undefined, code: string | undefined, digits = 2): string {
  return fmtNumber(v, code, digits, digits)
}

/** USD market cap in billions, e.g. "$1.25B" (en) / "US$1,25B" (es). */
export function fmtBillions(v: number | null | undefined, code: string | undefined, digits = 2): string {
  if (!isNum(v)) return NONE
  return currencySymbol('USD', code) + fmtFixed(v / 1e9, code, digits) + 'B'
}

/**
 * Currency prefix for display. In Spanish, USD is written "US$" so it is not mistaken for CLP's bare "$".
 * CLP and English USD keep "$".
 */
export function currencySymbol(currency: 'CLP' | 'USD', code?: string): string {
  if (currency === 'USD' && intlLocale(code).startsWith('es')) return 'US$'
  return '$'
}

/** Amount with an ISO code prefix, e.g. "USD 9.99" (en) or "USD 9,99" (es). */
export function fmtCurrencyCode(v: number | null | undefined, code: string | undefined, currency: 'CLP' | 'USD', digits = currency === 'CLP' ? 0 : 2): string {
  if (!isNum(v)) return NONE
  return v.toLocaleString(intlLocale(code), { style: 'currency', currency, currencyDisplay: 'code', minimumFractionDigits: digits, maximumFractionDigits: digits }).replace(/ /g, ' ')
}

export function fmtDate(d: Date | string | number, code: string | undefined, opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' }): string {
  return new Date(d).toLocaleDateString(intlLocale(code), opts)
}
