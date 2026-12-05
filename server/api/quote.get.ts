import { apiError } from '../utils/apiError'
import { MAX_QUOTE_SYMBOLS } from '../../utils/yahoo'
import { servicesFor, toHttpError } from '../utils/services'

export default defineEventHandler(async (event) => {
  const query = getQuery(event)
  const symbols = (query.symbols || query.symbol) as string | undefined
  if (!symbols) throw apiError(400, 'symbolsRequired')
  const list = symbols.split(',').map(s => s.trim()).filter(Boolean)
  if (list.length > MAX_QUOTE_SYMBOLS) throw apiError(400, 'tooManySymbols', { max: MAX_QUOTE_SYMBOLS })
  try {
    return await servicesFor(event).quotes(list)
  } catch (err) {
    toHttpError(err)
  }
})
