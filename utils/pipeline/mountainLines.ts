import { dailyMoves, stdDev } from '../tremor.ts'

interface Line { key: string; label: string; unit?: string; points: { timestamp: number; value?: number | null; lower?: number | null }[] }

export interface MountainLines {
  price: Line
  trend: Line
  /** Values of both lines on the days they share, oldest first. */
  prices: number[]
  trends: number[]
  timestamps: number[]
}

const MIN_POINTS = 20
/** The trend has to be clearly calmer than the price for the drawing to mean anything. */
const CALMER = 0.7

/**
 * Two price lines where one is a calmer version of the other, such as a price and its Kalman trend, read as a
 * mountain. Anything else (one line, other units, two unrelated prices) returns null and stays a line chart.
 */
export function mountainFromLines(lines: Line[]): MountainLines | null {
  if (lines.length !== 2 || lines.some(l => (l.unit ?? 'price') !== 'price')) return null
  const [first, second] = lines as [Line, Line]
  const byDay = new Map(second.points.map(p => [p.timestamp, p.value]))
  const shared = first.points
    .map(p => ({ timestamp: p.timestamp, a: p.value, b: byDay.get(p.timestamp) }))
    .filter((p): p is { timestamp: number; a: number; b: number } => typeof p.a === 'number' && typeof p.b === 'number' && p.a > 0 && p.b > 0)
  if (shared.length < MIN_POINTS || first.points.some(p => p.lower != null) || second.points.some(p => p.lower != null)) return null

  const a = shared.map(p => p.a)
  const b = shared.map(p => p.b)
  const roughA = stdDev(dailyMoves(a))
  const roughB = stdDev(dailyMoves(b))
  const timestamps = shared.map(p => p.timestamp)
  // A trend also stays near its price; two different assets do not.
  const near = shared.every(p => Math.abs(p.a / p.b - 1) < 0.5)
  if (!near) return null
  if (roughB < roughA * CALMER) return { price: first, trend: second, prices: a, trends: b, timestamps }
  if (roughA < roughB * CALMER) return { price: second, trend: first, prices: b, trends: a, timestamps }
  return null
}
