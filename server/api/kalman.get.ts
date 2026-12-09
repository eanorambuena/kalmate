import { apiError } from '../utils/apiError'
import { getHistory } from '../../utils/yahoo'
import { analyzeKalman, cleanHistory, kalmanCurrency } from '../../utils/kalmanAnalysis'
import { getCached, setCache } from '../../utils/cache'
import { servicesFor, toHttpError } from '../utils/services'
import { KALMAN_RANGES, numberIn, optionOf, requiredSymbol } from '../utils/validate'

const TTL_MS = 300_000

/** Best-effort quote currency; the shared quote cache answers it when the stock page already asked. */
async function quoteCurrency(event: any, symbol: string): Promise<string | null> {
  try {
    const q = await servicesFor(event).quotes([symbol])
    return (Array.isArray(q) ? q[0] : q)?.currency ?? null
  } catch {
    return null
  }
}

export default defineEventHandler(async (event) => {
  const query = getQuery(event)
  let symbol: string
  let range: (typeof KALMAN_RANGES)[number]
  let predict: number
  try {
    symbol = requiredSymbol(query.symbol)
    range = optionOf(query.range, 'range', KALMAN_RANGES) ?? '1y'
    predict = Math.floor(numberIn(query.predict, 'predict', 1, 60) ?? 10)
  } catch (err) {
    toHttpError(err)
  }

  try {
    // The history is cached per symbol and range only: varying `predict` must not refetch Yahoo,
    // and the analysis itself is cheap enough to run per request.
    const histKey = `kalman:hist:${symbol}:${range}`
    let hist = getCached<{ timestamps: number[]; prices: number[]; currency: string | null }>(histKey)
    if (!hist) {
      const [history, quoted] = await Promise.all([getHistory(symbol, range, '1d'), quoteCurrency(event, symbol)])
      hist = { ...cleanHistory(history ?? []), currency: kalmanCurrency(symbol, quoted) }
      setCache(histKey, hist, TTL_MS)
    }
    const { timestamps, prices, currency } = hist
    if (prices.length < 10) {
      // 422: the symbol exists but has too little history to analyze.
      throw apiError(422, 'notEnoughData')
    }
    return { symbol, currency, timestamps, prices, ...analyzeKalman(prices, predict) }
  } catch (error) {
    if (isError(error)) throw error
    // Unknown symbols answer 404, upstream failures 502, anything else 500.
    toHttpError(error)
  }
})
