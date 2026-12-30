import { dailyMoves, stdDev } from './tremor.ts'

/**
 * Geometry of the mountain and the seismograph. The trend is the ridge; its strata flatten with depth until they
 * become the resting line of the seismograph, which draws each day's move below ground. The price runs over the ridge.
 * Everything is in a SIZE x SIZE box that the SVG stretches, so the same drawing fits any width without scripts.
 */
export const SIZE = 1000

export interface MountainInput {
  /** Daily closes, oldest first. */
  prices: number[]
  /** Trend at each close (same length). */
  trend: number[]
  forecast?: { predicted: number[]; lower: number[]; upper: number[] } | null
  /** A slower trend, drawn as a far ridge. */
  far?: number[] | null
  /** Extra price that must stay in view, such as an alert level. */
  level?: number | null
  /** Share of the height above ground (0 to 1). */
  ground?: number
  /** Free share of the height above the highest point and under the lowest one. */
  top?: number
  base?: number
  /** Free share of the width after the last price. Ignored with a forecast. */
  right?: number
  strata?: number
}

export interface Mountain {
  strata: { path: string; depth: number }[]
  far: string | null
  ridge: string
  price: string
  soilY: number
  forecast: { shade: string; mist: string; line: string } | null
  levelY: number | null
  tremor: { line: string; band: { y: number; height: number; width: number } }
  /** Position of each price, its trend and its daily move, as shares of the box (0 to 1). */
  points: { x: number; y: number; trendY: number; moveY: number | null; move: number | null }[]
}

const round = (v: number) => Math.round(v * 10) / 10
const pathOf = (xs: number[], ys: number[], start = 'M') => xs.map((x, i) => `${i ? 'L' : start}${round(x)} ${round(ys[i]!)}`).join('')

export function buildMountain(input: MountainInput): Mountain | null {
  const { prices, trend, forecast, far, level, ground = 0.74, top = 0.08, base = 0.16, right = 0, strata = 5 } = input
  const n = prices.length
  if (n < 2 || trend.length !== n) return null

  const ahead = forecast?.predicted.length ? forecast : null
  const steps = n - 1 + (ahead?.predicted.length ?? 0)
  const span = ahead ? SIZE : SIZE * (1 - right)
  const groundY = SIZE * ground
  const values = [...prices, ...trend, ...(ahead ? [...ahead.lower, ...ahead.upper] : []), ...(far ?? []), ...(level != null ? [level] : [])]
  const min = Math.min(...values)
  const max = Math.max(...values)
  if (!Number.isFinite(min) || !Number.isFinite(max)) return null
  const range = max - min || Math.abs(max) * 0.01 || 1
  const x = (i: number) => (i / steps) * span
  const y = (v: number) => SIZE * top + ((max - v) / range) * (groundY - SIZE * (top + base))

  const xs = prices.map((_, i) => x(i))
  const priceY = prices.map(y)
  const trendY = trend.map(y)
  const lastX = xs[n - 1]!
  const lastTrendY = trendY[n - 1]!

  // The ridge goes on with the forecast's slope, or level to the right edge.
  const aheadXs = ahead ? ahead.predicted.map((_, i) => x(n + i)) : span < SIZE ? [SIZE] : []
  const aheadYs = ahead ? ahead.predicted.map(v => y(v - (ahead.predicted[0]! - trend[n - 1]!))) : aheadXs.map(() => lastTrendY)
  const ridgeXs = [...xs, ...aheadXs]
  const ridgeYs = [...trendY, ...aheadYs]
  const soilY = groundY + (SIZE - groundY) * 0.12
  const layers = Array.from({ length: strata }, (_, k) => {
    const share = k / strata
    const flat = share * share * 0.35 + share * 0.65
    return {
      depth: strata > 1 ? Math.round((k * 4) / (strata - 1)) : 0,
      path: `${pathOf(ridgeXs, ridgeYs.map(v => v + (soilY - v) * flat))}V${SIZE}H0Z`,
    }
  })

  const moves = dailyMoves(prices)
  const usual = stdDev(moves.slice(0, -1))
  const reach = Math.max(...moves.map(Math.abs), usual * 2.2) || 1
  const restY = groundY + (SIZE - groundY) * 0.56
  const moveY = (m: number) => restY - (m / reach) * (SIZE - groundY) * 0.38

  return {
    strata: layers,
    far: far?.length === n ? `${pathOf(xs, far.map(y))}H${SIZE}V${SIZE}H0Z` : null,
    ridge: pathOf(ridgeXs.slice(0, ahead ? n : undefined), ridgeYs.slice(0, ahead ? n : undefined)),
    price: pathOf(xs, priceY),
    soilY: round(soilY),
    forecast: ahead
      ? {
          shade: `${pathOf([lastX, ...aheadXs], [lastTrendY, ...aheadYs])}V${round(soilY)}H${round(lastX)}Z`,
          mist: `M${round(lastX)} ${round(priceY[n - 1]!)}${pathOf(aheadXs, ahead.upper.map(y), 'L')}${pathOf([...aheadXs].reverse(), [...ahead.lower].reverse().map(y), 'L')}Z`,
          line: `M${round(lastX)} ${round(priceY[n - 1]!)}${pathOf(aheadXs, ahead.predicted.map(y), 'L')}`,
        }
      : null,
    levelY: level != null ? round(y(level)) : null,
    tremor: {
      line: pathOf(moves.map((_, i) => xs[i + 1]!), moves.map(moveY)),
      band: { y: round(moveY(usual)), height: round(moveY(-usual) - moveY(usual)), width: round(ahead ? lastX : SIZE) },
    },
    points: prices.map((_, i) => ({
      x: xs[i]! / SIZE,
      y: priceY[i]! / SIZE,
      trendY: trendY[i]! / SIZE,
      move: i ? moves[i - 1]! : null,
      moveY: i ? moveY(moves[i - 1]!) / SIZE : null,
    })),
  }
}
