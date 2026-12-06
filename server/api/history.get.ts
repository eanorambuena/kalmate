import { servicesFor, toHttpError } from '../utils/services'
import { HISTORY_INTERVALS, HISTORY_RANGES, optionOf, requiredSymbol } from '../utils/validate'

export default defineEventHandler(async (event) => {
  const query = getQuery(event)
  try {
    const symbol = requiredSymbol(query.symbol)
    const range = optionOf(query.range, 'range', HISTORY_RANGES) ?? '1mo'
    const interval = optionOf(query.interval, 'interval', HISTORY_INTERVALS) ?? '1d'
    return await servicesFor(event).history(symbol, range, interval)
  } catch (err) {
    toHttpError(err)
  }
})
