import { apiError } from '../../utils/apiError'
import { requireUser } from '../../utils/auth'
import { toHttpError } from '../../utils/services'
import { boundedNumber, InputError, PRICE_MAX } from '../../utils/validate'
import { updateAlert } from '../../../utils/store'

export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const { id } = event.context.params as { id: string }
  const body = await readBody(event).catch(() => null)
  if (!id) throw apiError(400, 'idRequired')

  const update: Record<string, unknown> = {}
  try {
    if (body?.type !== undefined) {
      if (body.type !== 'above' && body.type !== 'below') throw new InputError('alertTypeInvalid')
      update.type = body.type
    }
    if (body?.targetPrice !== undefined) update.targetPrice = boundedNumber(body.targetPrice, 'targetPrice', 0, PRICE_MAX)
    if (body?.triggered !== undefined) {
      // Clients may only re-arm an alert; only the server-side check marks one as triggered.
      if (body.triggered !== false) throw new InputError('paramInvalid', { name: 'triggered' })
      update.triggered = false
    }
  } catch (err) {
    toHttpError(err)
  }

  if (!await updateAlert(user.id, id, update, event.context.cloudflare?.env)) {
    throw apiError(404, 'alertNotFound')
  }
  return { success: true }
})
