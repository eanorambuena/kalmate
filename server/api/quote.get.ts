import { MAX_QUOTE_SYMBOLS } from '../../utils/yahoo'
import { servicesFor, toHttpError } from '../utils/services'
import { singleString, symbolList } from '../utils/validate'

export default defineEventHandler(async (event) => {
  const query = getQuery(event)
  try {
    const list = symbolList(singleString(query.symbols, 'symbols') || query.symbol, MAX_QUOTE_SYMBOLS)
    return await servicesFor(event).quotes(list)
  } catch (err) {
    toHttpError(err)
  }
})
