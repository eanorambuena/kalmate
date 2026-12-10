// Pure helpers behind the chart legends, text summaries and keyboard stepping.
// Times are UTC seconds (lightweight-charts' time unit).

export interface SummaryPoint {
  time: number
  value: number
  high?: number
  low?: number
}

export interface ChartSummary {
  from: number
  to: number
  first: number
  last: number
  high: number
  low: number
  change: number
  /** Fraction (0.05 = +5%), or null when the first value is 0. */
  changePct: number | null
}

/** Range, first/last, high/low and change of a series; null when empty. */
export function summarize(points: SummaryPoint[]): ChartSummary | null {
  const rows = (points ?? []).filter(p => Number.isFinite(p?.time) && Number.isFinite(p?.value))
  if (!rows.length) return null
  let high = -Infinity
  let low = Infinity
  for (const p of rows) {
    high = Math.max(high, Number.isFinite(p.high) ? p.high! : p.value)
    low = Math.min(low, Number.isFinite(p.low) ? p.low! : p.value)
  }
  const first = rows[0]!
  const last = rows[rows.length - 1]!
  const change = last.value - first.value
  return {
    from: first.time, to: last.time, first: first.value, last: last.value, high, low, change,
    changePct: first.value !== 0 ? change / first.value : null,
  }
}

/** Change of point `index` against the previous one; null for the first point or an out-of-range index. */
export function changeVsPrevious(values: number[], index: number): { abs: number; pct: number | null } | null {
  if (index < 1 || index >= values.length) return null
  const prev = values[index - 1]!
  const cur = values[index]!
  if (!Number.isFinite(prev) || !Number.isFinite(cur)) return null
  return { abs: cur - prev, pct: prev !== 0 ? (cur - prev) / prev : null }
}

/**
 * Next index for a keyboard step over `length` points, or null when the key does not move.
 * `current` null means nothing is selected yet: the first step lands on the last point.
 */
export function stepIndex(key: string, current: number | null, length: number, page = 10): number | null {
  if (length <= 0) return null
  const last = length - 1
  const cur = current ?? last
  const clamp = (i: number) => Math.min(last, Math.max(0, i))
  switch (key) {
    case 'ArrowLeft': return current == null ? last : clamp(cur - 1)
    case 'ArrowRight': return current == null ? last : clamp(cur + 1)
    case 'PageUp': return clamp(cur - page)
    case 'PageDown': return clamp(cur + page)
    case 'Home': return 0
    case 'End': return last
    default: return null
  }
}

/** Index of the last point at or before `time` (binary search), or -1. */
export function indexAtOrBefore(data: { time: number }[], time: number): number {
  let lo = 0
  let hi = data.length - 1
  let found = -1
  while (lo <= hi) {
    const mid = (lo + hi) >> 1
    if (data[mid]!.time <= time) { found = mid; lo = mid + 1 } else hi = mid - 1
  }
  return found
}

/** Chart height in px for a viewport width: shorter on phones so the page stays scrollable around it. */
export function chartHeightFor(width: number, phone: number, desktop: number): number {
  return width < 640 ? phone : desktop
}
