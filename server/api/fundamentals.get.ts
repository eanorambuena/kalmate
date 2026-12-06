import { apiError } from '../utils/apiError'
import { servicesFor, toHttpError } from '../utils/services'
import { requiredSymbol, singleString } from '../utils/validate'

export default defineEventHandler(async (event) => {
  const query = getQuery(event)
  try {
    const symbol = requiredSymbol(query.symbol)
    const asOf = singleString(query.asOf, 'asOf') || new Date().toISOString().slice(0, 10)
    if (!/^\d{4}-\d{2}-\d{2}$/.test(asOf) || Number.isNaN(Date.parse(asOf))) throw apiError(400, 'asOfFormat')
    return await servicesFor(event).fundamentals(symbol, asOf)
  } catch (err) {
    toHttpError(err)
  }
})
