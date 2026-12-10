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

/** Decimals a price is shown with in its own currency: CLP has no minor unit in practice, the rest use 2. */
export function priceDecimals(currency: string | null | undefined): number {
  return currency?.toUpperCase() === 'CLP' ? 0 : 2
}

/**
 * Prefix that labels an amount in `currency`. CLP is "$" in Spanish (Chilean usage) and "CLP " in English,
 * where "$" alone would read as US dollars. USD follows currencySymbol(); any other ISO code is written
 * as the code ("EUR 12.50"). An unknown currency gets no prefix: the bare number is never mislabeled.
 */
export function currencyPrefix(currency: string | null | undefined, code?: string): string {
  const c = currency?.toUpperCase()
  if (!c) return ''
  if (c === 'CLP') return intlLocale(code).startsWith('es') ? '$' : 'CLP '
  if (c === 'USD') return currencySymbol('USD', code)
  return `${c} `
}

/** A price in the instrument's own quote currency, e.g. "$1,234.50", "US$1.234,50", "$12.345" (CLP, es). */
export function fmtPrice(v: number | null | undefined, code: string | undefined, currency: string | null | undefined, decimals = priceDecimals(currency)): string {
  if (!isNum(v)) return '-'
  const sign = v < 0 ? '-' : ''
  return sign + currencyPrefix(currency, code) + fmtFixed(Math.abs(v), code, decimals)
}

/** Large amounts scaled to T / B / M by magnitude in their own currency, e.g. "$2.50T", "CLP 830.00B". */
export function fmtCompactAmount(v: number | null | undefined, code: string | undefined, currency: string | null | undefined, digits = 2): string {
  if (!isNum(v)) return '-'
  const abs = Math.abs(v)
  const [div, unit] = abs >= 1e12 ? [1e12, 'T'] : abs >= 1e9 ? [1e9, 'B'] : abs >= 1e6 ? [1e6, 'M'] : [1, '']
  const body = unit ? fmtFixed(abs / div, code, digits) + unit : fmtFixed(abs, code, 0)
  return (v < 0 ? '-' : '') + currencyPrefix(currency, code) + body
}
