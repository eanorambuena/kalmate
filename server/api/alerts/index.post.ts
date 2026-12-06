import { apiError } from '../../utils/apiError'
import { requireUser } from '../../utils/auth'
import { toHttpError } from '../../utils/services'
import { boundedNumber, PRICE_MAX, requiredSymbol } from '../../utils/validate'
import { addAlert, getAlerts, MAX_ALERTS } from '../../../utils/store'

export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const body = await readBody(event).catch(() => null)
  const { type } = body ?? {}

  if (type !== 'above' && type !== 'below') {
    if (!type || body?.symbol == null || body?.targetPrice == null) throw apiError(400, 'alertFieldsRequired')
    throw apiError(400, 'alertTypeInvalid')
  }

  let alert
  try {
    alert = {
      id: crypto.randomUUID(),
      symbol: requiredSymbol(body?.symbol, 'alertFieldsRequired'),
      type: type as 'above' | 'below',
      targetPrice: boundedNumber(body?.targetPrice, 'targetPrice', 0, PRICE_MAX),
      triggered: false,
      createdAt: new Date().toISOString(),
    }
  } catch (err) {
    toHttpError(err)
  }

  const env = event.context.cloudflare?.env
  if ((await getAlerts(user.id, env)).length >= MAX_ALERTS) {
    throw apiError(400, 'listFull', { max: MAX_ALERTS })
  }
  return addAlert(user.id, alert, env)
})
