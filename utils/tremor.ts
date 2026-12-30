/**
 * How much a price moved, compared with how much it usually moves: the "tremor" the app draws as a seismograph.
 * Pure functions over daily closes, oldest first.
 */

/** Daily moves before the last one that count as "usual": about one month of sessions. */
export const USUAL_DAYS = 21
const MIN_USUAL_DAYS = 8

export type TremorLevel = 'quiet' | 'normal' | 'moving' | 'strong'

export interface Tremor {
  /** Last session's move, in percent. */
  move: number
  /** Standard deviation of the previous daily moves, in percent. */
  usual: number
  /** |move| divided by usual. */
  ratio: number
  level: TremorLevel
}

const isPrice = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v > 0

/** Percent change from each close to the next. */
export function dailyMoves(closes: number[]): number[] {
  return closes.slice(1).map((v, i) => (v / closes[i]! - 1) * 100)
}

/** Sample standard deviation; 0 with fewer than two values. */
export function stdDev(values: number[]): number {
  if (values.length < 2) return 0
  const mean = values.reduce((a, b) => a + b, 0) / values.length
  return Math.sqrt(values.reduce((a, b) => a + (b - mean) ** 2, 0) / (values.length - 1))
}

export function tremorLevel(ratio: number): TremorLevel {
  if (ratio < 0.5) return 'quiet'
  if (ratio < 1.5) return 'normal'
  return ratio < 2.5 ? 'moving' : 'strong'
}

/**
 * The last session against the month before it, or null without enough history to compare.
 * `today` is the live move in percent, for when the closes are older than the quote.
 */
export function tremorOf(closes: number[] | null | undefined, today?: number | null): Tremor | null {
  const moves = dailyMoves((closes ?? []).filter(isPrice))
  const before = moves.slice(0, -1).slice(-USUAL_DAYS)
  const usual = stdDev(before)
  if (before.length < MIN_USUAL_DAYS || !(usual > 0)) return null
  const move = typeof today === 'number' && Number.isFinite(today) ? today : moves[moves.length - 1]!
  const ratio = Math.abs(move) / usual
  return { move, usual, ratio, level: tremorLevel(ratio) }
}

/** How many moves were more than `times` the usual size, over how many days. */
export function bigMoves(closes: number[], times = 2): { count: number; days: number; worst: number; worstIndex: number } {
  const moves = dailyMoves(closes)
  const usual = stdDev(moves)
  let worstIndex = 0
  moves.forEach((m, i) => { if (Math.abs(m) > Math.abs(moves[worstIndex]!)) worstIndex = i })
  return {
    count: usual > 0 ? moves.filter(m => Math.abs(m) > times * usual).length : 0,
    days: moves.length,
    worst: moves[worstIndex] ?? 0,
    worstIndex,
  }
}
