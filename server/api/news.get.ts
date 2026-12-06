import { servicesFor, toHttpError } from '../utils/services'
import { optionalSymbol } from '../utils/validate'

export default defineEventHandler(async (event) => {
  try {
    const symbol = optionalSymbol(getQuery(event).symbol)
    return await servicesFor(event).news(symbol)
  } catch (err) {
    toHttpError(err)
  }
})
