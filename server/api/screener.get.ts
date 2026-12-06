/**
 * GET /api/screener
 *
 * Query: q (preset name or search text, max 100 chars), minPrice, maxPrice (inclusive, >= 0),
 * sortBy (regularMarketChangePercent | regularMarketChange | regularMarketPrice | marketCap |
 * regularMarketVolume; default regularMarketChangePercent), sortDir (asc | desc; default desc).
 *
 * Response body: array of quote rows, at most 30, unchanged shape. Rows have no value for the
 * sort key go last in both directions. Prices and market caps are in each row's `currency`
 * (Chilean .SN quotes are CLP, US quotes USD), so they are not comparable across currencies.
 *
 * Added headers (the body stays an array):
 * - `x-screener-partial: true` when some requested symbols had no quote. The rows are the ones
 *   that loaded. The UI can show a "some data unavailable" note.
 * - `x-screener-missing`: comma-separated symbols that had no quote (only with partial).
 * - `cache-control: public, max-age=60`: the screen is the same for every viewer.
 *
 * Errors: 400 for invalid params. 502 when Yahoo fails for every symbol. A partial Yahoo
 * failure is not an error.
 */
import { servicesFor, toHttpError } from '../utils/services'
import { numberIn, optionOf, optionalText, PRICE_MAX, SCREENER_SORT_DIRS, SCREENER_SORT_KEYS, TEXT_MAX } from '../utils/validate'

export default defineEventHandler(async (event) => {
  const query = getQuery(event)
  try {
    const result = await servicesFor(event).screenerResult({
      q: optionalText(query.q, 'q', TEXT_MAX),
      minPrice: numberIn(query.minPrice, 'minPrice', 0, PRICE_MAX),
      maxPrice: numberIn(query.maxPrice, 'maxPrice', 0, PRICE_MAX),
      sortBy: optionOf(query.sortBy, 'sortBy', SCREENER_SORT_KEYS),
      sortDir: optionOf(query.sortDir, 'sortDir', SCREENER_SORT_DIRS),
    })
    setResponseHeader(event, 'cache-control', 'public, max-age=60')
    if (result.partial) {
      setResponseHeader(event, 'x-screener-partial', 'true')
      setResponseHeader(event, 'x-screener-missing', result.missing.join(','))
    }
    return result.rows
  } catch (err) {
    toHttpError(err)
  }
})
