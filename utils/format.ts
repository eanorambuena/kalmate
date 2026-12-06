// Locale-aware number and date formatting for display text.
// Anything parsed back or stored as data must keep using fixed formats (toFixed, ISO dates).

/** Intl locale tag used for each app language. Spanish uses es-CL (Latin American grouping, and Kalmate's CLP audience). */
const INTL: Record<string, string> = { en: 'en-US', es: 'es-CL', pt: 'pt-BR' }

export function intlLocale(code?: string): string {
  return INTL[code ?? 'en'] ?? 'en-US'
}

const NONE = '—'
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)

export function fmtNumber(v: number | null | undefined, code: string | undefined, min = 0, max = min): string {
  if (!isNum(v)) return NONE
  return v.toLocaleString(intlLocale(code), { minimumFractionDigits: min, maximumFractionDigits: max })
}

/** Fixed number of decimals, like toFixed() but with the locale's separators. */
export function fmtFixed(v: number | null | undefined, code: string | undefined, digits = 2): string {
  return fmtNumber(v, code, digits, digits)
}

/** Market cap in billions, e.g. "$1.25B" / "$1,25B". */
export function fmtBillions(v: number | null | undefined, code: string | undefined, digits = 2): string {
  if (!isNum(v)) return NONE
  return '$' + fmtFixed(v / 1e9, code, digits) + 'B'
}

export function fmtDate(d: Date | string | number, code: string | undefined, opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' }): string {
  return new Date(d).toLocaleDateString(intlLocale(code), opts)
}
