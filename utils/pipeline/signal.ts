/** What a wire carries: `raw` is a price with its noise, `calm` a smoothed series, `plain` a symbol or a single number. */
export type SignalKind = 'raw' | 'calm' | 'plain'

const RAW_PORTS = new Set(['priceSeries', 'candleSeries'])
const CALM_PORTS = new Set(['smaSeries', 'emaSeries', 'smoothed', 'forecastSeries', 'fairValueSeries'])

/** Kind of the wire that leaves an output port. */
export function signalKind(port: string | null | undefined): SignalKind {
  if (!port) return 'plain'
  return RAW_PORTS.has(port) ? 'raw' : CALM_PORTS.has(port) ? 'calm' : 'plain'
}

interface Point { x: number; y: number }

const STEP = 7
const STRAIGHT_ENDS = 18

/**
 * SVG path of a wire between two ports: the usual S curve with the signal drawn along it.
 * Null for plain wires and for wires too short to show anything.
 */
export function signalPath(kind: SignalKind, from: Point, to: Point): string | null {
  if (kind === 'plain') return null
  const reach = Math.max(40, Math.abs(to.x - from.x) / 2)
  const at = (t: number): Point => {
    const u = 1 - t
    const mix = (a: number, b: number, c: number, d: number) => u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * d
    return { x: mix(from.x, from.x + reach, to.x - reach, to.x), y: mix(from.y, from.y, to.y, to.y) }
  }
  // Even steps along the curve, so the signal does not stretch where the curve runs fast.
  const curve = Array.from({ length: 121 }, (_, i) => at(i / 120))
  const lengths = [0]
  for (let i = 1; i < curve.length; i++) lengths.push(lengths[i - 1]! + Math.hypot(curve[i]!.x - curve[i - 1]!.x, curve[i]!.y - curve[i - 1]!.y))
  const total = lengths[lengths.length - 1]!
  if (total < STRAIGHT_ENDS * 3) return null

  const count = Math.round(total / STEP)
  const points: string[] = []
  let j = 1
  for (let i = 0; i <= count; i++) {
    const distance = (i / count) * total
    while (j < lengths.length - 1 && lengths[j]! < distance) j++
    const a = curve[j - 1]!
    const b = curve[j]!
    const span = lengths[j]! - lengths[j - 1]! || 1
    const share = (distance - lengths[j - 1]!) / span
    // The signal fades in and out next to the ports so the wire meets them straight.
    const fade = Math.min(1, Math.max(0, Math.min(distance, total - distance) - STRAIGHT_ENDS) / STRAIGHT_ENDS)
    const height = kind === 'raw' ? (i % 2 ? 1 : -1) * (5 + 3 * Math.sin(i * 2.3)) : 5 * Math.sin((distance / total) * Math.PI * 4)
    const x = a.x + (b.x - a.x) * share - ((b.y - a.y) / span) * height * fade
    const y = a.y + (b.y - a.y) * share + ((b.x - a.x) / span) * height * fade
    points.push(`${x.toFixed(1)} ${y.toFixed(1)}`)
  }
  return `M${points.join('L')}`
}
