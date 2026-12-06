import { requireUser } from '../../utils/auth'
import { getPortfolio } from '../../../utils/store'

export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  return getPortfolio(user.id, event.context.cloudflare?.env)
})
