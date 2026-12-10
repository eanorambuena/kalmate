import { servicesFor, toHttpError } from '../utils/services'
import { isoDate, requiredSymbol } from '../utils/validate'

export default defineEventHandler(async (event) => {
  const query = getQuery(event)
  try {
    const symbol = requiredSymbol(query.symbol)
    // InputError, not apiError: toHttpError maps only InputError to 400 and would turn an apiError into a 500.
    const asOf = isoDate(query.asOf, 'asOf') ?? new Date().toISOString().slice(0, 10)
    return await servicesFor(event).fundamentals(symbol, asOf)
  } catch (err) {
    toHttpError(err)
  }
})
