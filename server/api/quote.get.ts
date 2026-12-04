import { MAX_QUOTE_SYMBOLS } from '../../utils/yahoo'
import { servicesFor, toHttpError } from '../utils/services'

export default defineEventHandler(async (event) => {
  const query = getQuery(event)
  const symbols = (query.symbols || query.symbol) as string | undefined
  if (!symbols) throw createError({ statusCode: 400, statusMessage: 'symbol or symbols parameter required' })
  const list = symbols.split(',').map(s => s.trim()).filter(Boolean)
  if (list.length > MAX_QUOTE_SYMBOLS) throw createError({ statusCode: 400, statusMessage: `At most ${MAX_QUOTE_SYMBOLS} symbols per request` })
  try {
    return await servicesFor(event).quotes(list)
  } catch (err) {
    toHttpError(err)
  }
})
