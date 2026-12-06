import { servicesFor, toHttpError } from '../../utils/services'
import { requiredSymbol } from '../../utils/validate'

export default defineEventHandler(async (event) => {
  const query = getQuery(event)
  try {
    const symbol = requiredSymbol(query.symbol)
    return await servicesFor(event).fundamentalsHistory(symbol)
  } catch (err) {
    toHttpError(err)
  }
})
