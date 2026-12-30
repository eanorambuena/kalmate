import { MAX_CLOSES_SYMBOLS } from '../../utils/providers/services'
import { servicesFor, toHttpError } from '../utils/services'
import { symbolList } from '../utils/validate'

/** Three months of daily closes for several symbols: `{ AAPL: [..], SPY: [..] }`. Feeds the mountains in the market tables. */
export default defineEventHandler(async (event) => {
  try {
    const symbols = symbolList(getQuery(event).symbols, MAX_CLOSES_SYMBOLS)
    const closes = await servicesFor(event).closes(symbols)
    // A partial answer is not worth keeping in shared caches.
    if (symbols.some(s => !closes[s])) setHeader(event, 'Cache-Control', 'no-store')
    return closes
  } catch (err) {
    toHttpError(err)
  }
})
