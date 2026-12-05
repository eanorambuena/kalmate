import { apiError } from '../../utils/apiError'
import { removeHolding } from '../../../utils/store'

export default defineEventHandler(async (event) => {
  const { id } = event.context.params as { id: string }
  if (!id) {
    throw apiError(400, 'idRequired')
  }
  await removeHolding(id, event.context.cloudflare?.env)
  return { success: true }
})
