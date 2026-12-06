import { apiError } from '../../utils/apiError'
import { requireUser } from '../../utils/auth'
import { removeAlert } from '../../../utils/store'

export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const { id } = event.context.params as { id: string }
  if (!id) throw apiError(400, 'idRequired')
  if (!await removeAlert(user.id, id, event.context.cloudflare?.env)) {
    throw apiError(404, 'alertNotFound')
  }
  return { success: true }
})
