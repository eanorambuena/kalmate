import { apiError } from '../../utils/apiError'
import { servicesFor, toHttpError } from '../../utils/services'

export default defineEventHandler(async (event) => {
  const query = getQuery(event)
  const symbol = String(query.symbol || '').trim()
  if (!symbol) throw apiError(400, 'symbolRequired')
  try {
    return await servicesFor(event).fundamentalsHistory(symbol)
  } catch (err) {
    toHttpError(err)
  }
})
