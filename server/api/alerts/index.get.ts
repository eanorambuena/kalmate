import { requireUser } from '../../utils/auth'
import { getAlerts } from '../../../utils/store'

export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  return getAlerts(user.id, event.context.cloudflare?.env)
})
