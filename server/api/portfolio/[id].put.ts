import { apiError } from '../../utils/apiError'
import { requireUser } from '../../utils/auth'
import { toHttpError } from '../../utils/services'
import { boundedNumber, optionalText, PRICE_MAX } from '../../utils/validate'
import { updateHolding } from '../../../utils/store'

const SHARES_MAX = 1_000_000_000_000

export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const { id } = event.context.params as { id: string }
  const body = await readBody(event).catch(() => null)
  if (!id) throw apiError(400, 'idRequired')

  const update: Record<string, unknown> = {}
  try {
    if (body?.shares !== undefined) update.shares = boundedNumber(body.shares, 'shares', -SHARES_MAX, SHARES_MAX)
    if (body?.avgPrice !== undefined) update.avgPrice = boundedNumber(body.avgPrice, 'avgPrice', 0, PRICE_MAX)
    if (body?.notes !== undefined) update.notes = optionalText(body.notes, 'notes', 500) ?? ''
  } catch (err) {
    toHttpError(err)
  }

  // Another account's id is simply not found here: the store only looks in this user's list.
  if (!await updateHolding(user.id, id, update, event.context.cloudflare?.env)) {
    throw apiError(404, 'holdingNotFound')
  }
  return { success: true }
})
