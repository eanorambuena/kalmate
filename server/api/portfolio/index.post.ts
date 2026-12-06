import { apiError } from '../../utils/apiError'
import { requireUser } from '../../utils/auth'
import { toHttpError } from '../../utils/services'
import { boundedNumber, optionalText, requiredSymbol, PRICE_MAX } from '../../utils/validate'
import { addHolding, getPortfolio, MAX_HOLDINGS } from '../../../utils/store'

const SHARES_MAX = 1_000_000_000_000

export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const body = await readBody(event).catch(() => null)

  let holding
  try {
    holding = {
      id: crypto.randomUUID(),
      symbol: requiredSymbol(body?.symbol, 'portfolioFieldsRequired'),
      shares: boundedNumber(body?.shares, 'shares', -SHARES_MAX, SHARES_MAX),
      avgPrice: boundedNumber(body?.avgPrice, 'avgPrice', 0, PRICE_MAX),
      notes: optionalText(body?.notes, 'notes', 500) ?? '',
      createdAt: new Date().toISOString(),
    }
  } catch (err) {
    toHttpError(err)
  }

  const env = event.context.cloudflare?.env
  if ((await getPortfolio(user.id, env)).holdings.length >= MAX_HOLDINGS) {
    throw apiError(400, 'listFull', { max: MAX_HOLDINGS })
  }
  return addHolding(user.id, holding, env)
})
