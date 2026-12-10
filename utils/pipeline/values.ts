export interface SeriesPoint {
  timestamp: number
  value: number
  lower?: number
  upper?: number
}

export type Series = SeriesPoint[]

const DAY_MS = 86_400_000
const NUMERIC_FAMILY = new Set(['price', 'scalar', 'signal'])

function isFiniteNumber(x: unknown): x is number {
  return typeof x === 'number' && Number.isFinite(x)
}

/** Timestamps below 1e11 are in seconds (true until the year 5138 in ms terms). */
export function toMs(ts: number): number {
  return ts < 1e11 ? ts * 1000 : ts
}

/** Turns any supported input into a millisecond series sorted by time. */
export function normalizeSeries(input: any): Series {
  return parseSeries(input, true)
}

function parseSeries(input: any, toMilliseconds: boolean): Series {
  if (!Array.isArray(input) || input.length === 0) return []

  if (input.every(v => typeof v === 'number')) {
    const now = Date.now()
    const n = input.length
    const out: Series = []
    for (let i = 0; i < n; i++) {
      const v = input[i] as number
      if (!isFiniteNumber(v)) continue
      out.push({ timestamp: now - (n - 1 - i) * DAY_MS, value: v })
    }
    return out
  }

  const out: Series = []
  for (const p of input) {
    if (!p || typeof p !== 'object') continue
    const raw = p.timestamp ?? p.t
    if (!isFiniteNumber(raw)) continue
    const value = typeof p.value === 'number' ? p.value : typeof p.close === 'number' ? p.close : p.c
    if (!isFiniteNumber(value)) continue
    const point: SeriesPoint = { timestamp: toMilliseconds ? toMs(raw) : raw, value }
    if (isFiniteNumber(p.lower)) point.lower = p.lower
    if (isFiniteNumber(p.upper)) point.upper = p.upper
    out.push(point)
  }
  out.sort((a, b) => a.timestamp - b.timestamp)
  return out
}

type Kind = 'number' | 'numberArray' | 'series' | 'empty' | null

function kindOf(x: any): Kind {
  if (typeof x === 'number') return 'number'
  if (!Array.isArray(x)) return null
  if (x.length === 0) return 'empty'
  if (x.every(v => typeof v === 'number')) return 'numberArray'
  if (x.every(v => v !== null && typeof v === 'object' && !Array.isArray(v))) return 'series'
  return null
}

function opFn(op: string): (x: number, y: number) => number {
  switch (op) {
    case '-': return (x, y) => x - y
    case '*': return (x, y) => x * y
    case '/': return (x, y) => x / y
    default: return (x, y) => x + y
  }
}

/** Combines two operands (numbers, series or number arrays) with one of + - * /. */
export function combine(a: any, b: any, op: string): any {
  const f = opFn(op)
  const ka = kindOf(a)
  const kb = kindOf(b)
  if (ka === null || kb === null) return null

  if (ka === 'empty' || kb === 'empty') {
    // An empty array with a valid operand yields an empty result.
    return []
  }

  if (ka === 'number' && kb === 'number') {
    if (op === '/' && b === 0) return null
    const r = f(a, b)
    return Number.isFinite(r) ? r : null
  }

  if (ka === 'numberArray' || kb === 'numberArray') {
    if (ka === 'series' || kb === 'series') return null
    if (ka === 'numberArray' && kb === 'numberArray') {
      const len = Math.min(a.length, b.length)
      const out: number[] = new Array(len)
      for (let i = 0; i < len; i++) out[i] = finiteOrZero(f(a[i], b[i]))
      return out
    }
    if (ka === 'numberArray' && kb === 'number') {
      return a.map((x: number) => finiteOrZero(f(x, b)))
    }
    if (ka === 'number' && kb === 'numberArray') {
      return b.map((y: number) => finiteOrZero(f(a, y)))
    }
    return null
  }

  // At least one side is a series; numbers broadcast over it.
  if (ka === 'series' && kb === 'series') {
    // Timestamps are returned as given (already ms in the pipeline). Daily bars from different
    // venues carry different times of day (Yahoo stamps each bar with its session open: US stocks
    // 13:30Z, FX 23:00Z the evening before), so two daily series are joined by trading day.
    const sa = parseSeries(a, false)
    const sb = parseSeries(b, false)
    const key = isDaily(sa) && isDaily(sb) ? tradingDay : (ts: number) => ts
    const byKey = new Map<number, number>()
    for (const p of sb) byKey.set(key(p.timestamp), p.value)
    const out: Series = []
    for (const p of sa) {
      const other = byKey.get(key(p.timestamp))
      if (other === undefined) continue
      const r = f(p.value, other)
      if (Number.isFinite(r)) out.push({ timestamp: p.timestamp, value: r })
    }
    return out
  }
  if (ka === 'series' && kb === 'number') {
    if (op === '/' && b === 0) return []
    return mapSeries(parseSeries(a, false), v => f(v, b))
  }
  if (ka === 'number' && kb === 'series') {
    return mapSeries(parseSeries(b, false), v => f(a, v))
  }
  return null
}

/** Shift applied before taking the UTC date: a bar opening at 22:00Z or later belongs to the next day's session. */
const SESSION_SHIFT_MS = 2 * 3_600_000

/** Trading-day key of a daily bar (any venue from UTC-10 to UTC+12 opens on its own date after the shift). */
function tradingDay(ts: number): number {
  return Math.floor((toMs(ts) + SESSION_SHIFT_MS) / DAY_MS)
}

/** Whether the series is daily or coarser: median spacing of at least 20 hours. */
function isDaily(s: Series): boolean {
  if (s.length < 2) return false
  const gaps: number[] = []
  for (let i = 1; i < s.length; i++) gaps.push(toMs(s[i]!.timestamp) - toMs(s[i - 1]!.timestamp))
  gaps.sort((x, y) => x - y)
  return gaps[Math.floor(gaps.length / 2)]! >= 20 * 3_600_000
}

function finiteOrZero(r: number): number {
  return Number.isFinite(r) ? r : 0
}

function mapSeries(s: Series, g: (v: number) => number): Series {
  const out: Series = []
  for (const p of s) {
    const r = g(p.value)
    if (Number.isFinite(r)) out.push({ timestamp: p.timestamp, value: r })
  }
  return out
}

/** Last numeric value of a number, number array or series; null otherwise. */
export function lastValue(x: any): number | null {
  if (typeof x === 'number') return Number.isFinite(x) ? x : null
  if (!Array.isArray(x) || x.length === 0) return null
  if (x.every(v => typeof v === 'number')) {
    const last = x[x.length - 1]
    return Number.isFinite(last) ? last! : null
  }
  const s = normalizeSeries(x)
  return s.length ? s[s.length - 1]!.value : null
}

/** Locale used when none is passed: stable English, since results are also stored as data (node output text). */
const DEFAULT_LOCALE = 'en-US'

const makeFmt = (locale: string) => {
  const fmt = (min: number, max: number) => (v: number) =>
    v.toLocaleString(locale, { minimumFractionDigits: min, maximumFractionDigits: max })
  return { fmt2: fmt(2, 2), fmt1: fmt(1, 1), fmtTrim: (v: number) => v.toLocaleString(locale, { maximumFractionDigits: 6 }) }
}

/**
 * Formats a value for display in the given unit.
 * Pass an Intl locale (e.g. 'es-CL') to localize separators; the default stays en-US so stored text is stable.
 */
export function formatValue(v: any, unit?: string, locale: string = DEFAULT_LOCALE): string {
  if (typeof v === 'string') return v
  if (!isFiniteNumber(v)) return '—'
  const { fmt2, fmt1, fmtTrim } = makeFmt(locale)

  switch (unit) {
    case 'price':
      return Math.abs(v) >= 1 ? fmt2(v) : fmtTrim(v)
    case 'percent': {
      const x = v * 100
      const sign = x > 0 ? '+' : x < 0 ? '-' : ''
      return `${sign}${fmt2(Math.abs(x))}%`
    }
    case 'index':
      return fmt1(v)
    case 'ratio':
      return `${fmt1(v)}x`
    case 'money': {
      const abs = Math.abs(v)
      const sign = v < 0 ? '-' : ''
      const units: Array<[number, string]> = [[1e12, 'T'], [1e9, 'B'], [1e6, 'M'], [1e3, 'K']]
      for (const [div, suffix] of units) {
        if (abs >= div) return `${sign}${fmt2(abs / div)}${suffix}`
      }
      return `${sign}${fmt2(abs)}`
    }
    default:
      return Math.abs(v) >= 1 ? fmt2(v) : fmtTrim(v)
  }
}

/** Whether an output of type sourceType may feed an input of type targetType. */
export function canConnect(sourceType: string, targetType: string): boolean {
  if (sourceType === 'any' || targetType === 'any') return true
  if (sourceType === targetType) return true
  return NUMERIC_FAMILY.has(sourceType) && NUMERIC_FAMILY.has(targetType)
}
