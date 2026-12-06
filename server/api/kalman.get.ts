import { codedError } from '../../utils/pipeline/errors'
import { getHistory } from '../../utils/yahoo'
import { analyzeKalman, cleanHistory } from '../../utils/kalmanAnalysis'
import { getCached, setCache } from '../../utils/cache'
import { toHttpError } from '../utils/services'
import { KALMAN_RANGES, numberIn, optionOf, requiredSymbol } from '../utils/validate'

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

  const cacheKey = `kalman:v2:${symbol}:${range}:${predict}`
  const cached = getCached<any>(cacheKey)
  if (cached) return cached

  try {
    const history = await getHistory(symbol, range, '1d')
    const { timestamps, prices } = cleanHistory(history ?? [])
    if (prices.length < 10) {
      return { ...codedError('notEnoughData'), symbol }
    }

    const response = { symbol, timestamps, prices, ...analyzeKalman(prices, predict) }
    setCache(cacheKey, response, 300_000)
    return response
  } catch (error) {
    // Unknown symbols answer 404, upstream failures 502, anything else 500.
    toHttpError(error)
  }
})
