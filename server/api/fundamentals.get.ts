import { apiError } from '../utils/apiError'
import { servicesFor, toHttpError } from '../utils/services'

export default defineEventHandler(async (event) => {
  const query = getQuery(event)
  const symbol = String(query.symbol || '').trim()
  const asOf = String(query.asOf || new Date().toISOString().slice(0, 10))
  if (!symbol) throw apiError(400, 'symbolRequired')
  if (!/^\d{4}-\d{2}-\d{2}$/.test(asOf)) throw apiError(400, 'asOfFormat')
  try {
    return await servicesFor(event).fundamentals(symbol, asOf)
  } catch (err) {
    toHttpError(err)
  }
})
