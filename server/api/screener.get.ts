import { servicesFor, toHttpError } from '../utils/services'
import { numberIn, optionOf, optionalText, PRICE_MAX, SCREENER_SORT_DIRS, SCREENER_SORT_KEYS, TEXT_MAX } from '../utils/validate'

export default defineEventHandler(async (event) => {
  const query = getQuery(event)
  try {
    return await servicesFor(event).screener({
      q: optionalText(query.q, 'q', TEXT_MAX),
      minPrice: numberIn(query.minPrice, 'minPrice', 0, PRICE_MAX),
      maxPrice: numberIn(query.maxPrice, 'maxPrice', 0, PRICE_MAX),
      sortBy: optionOf(query.sortBy, 'sortBy', SCREENER_SORT_KEYS),
      sortDir: optionOf(query.sortDir, 'sortDir', SCREENER_SORT_DIRS),
    })
  } catch (err) {
    toHttpError(err)
  }
})
