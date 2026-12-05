import { apiError } from '../../utils/apiError'
import { addAlert } from '../../../utils/store'

export default defineEventHandler(async (event) => {
  const body = await readBody(event)
  const { symbol, type, targetPrice } = body

  if (!symbol || !type || targetPrice == null) {
    throw apiError(400, 'alertFieldsRequired')
  }
  if (type !== 'above' && type !== 'below') {
    throw apiError(400, 'alertTypeInvalid')
  }

  const alert = {
    id: crypto.randomUUID(),
    symbol: symbol.toUpperCase(),
    type: type as 'above' | 'below',
    targetPrice: Number(targetPrice),
    triggered: false,
    createdAt: new Date().toISOString(),
  }

  return addAlert(alert, event.context.cloudflare?.env)
})
