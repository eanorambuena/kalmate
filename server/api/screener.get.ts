/**
 * GET /api/screener
 *
 * Query: q (preset name or search text, max 100 chars), minPrice, maxPrice (inclusive, >= 0),
 * sortBy (regularMarketChangePercent | regularMarketChange | regularMarketPrice | marketCap |
 * regularMarketVolume; default regularMarketChangePercent), sortDir (asc | desc; default desc).
 *
 * Response body: array of quote rows, at most 30, unchanged shape. Rows with no value for the
 * sort key go last in both directions. A row's marketCap is null when unknown. Prices and market
 * caps are in each row's `currency` (Chilean .SN quotes are CLP, US quotes USD). Market caps are
 * compared only within one currency: the leading currency's rows come first, then other currencies.
 *
 * Added headers (the body stays an array):
 * - `x-screener-partial: true` when some data is missing: a requested symbol had no quote, or
 *   market caps were skipped. The UI can show a "some data unavailable" note.
 * - `x-screener-missing`: comma-separated symbols that had no quote (only with partial, capped
 *   at 200 characters).
 * - `x-screener-mcap-partial: true` when market caps were skipped for some rows.
 * - `cache-control`: `public, max-age=60` for a full screen; `no-store` for a partial one.
 *
 * Errors: 400 for invalid params. 502 when Yahoo fails for every symbol. A partial Yahoo
 * failure is not an error.
 */
import { servicesFor, toHttpError } from '../utils/services'
import { screenerHeaders } from '../utils/screenerHeaders'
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
    for (const [name, value] of Object.entries(screenerHeaders(result))) setResponseHeader(event, name, value)
    return result.rows
  } catch (err) {
    toHttpError(err)
  }
})
