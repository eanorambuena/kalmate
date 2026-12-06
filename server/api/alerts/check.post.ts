import { apiError } from '../../utils/apiError'
import { requireUser } from '../../utils/auth'
import { checkAlerts } from '../../../utils/alerts'
import { getCached, setCache } from '../../../utils/cache'

export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  // Cache per account: a shared key would hand one user's check results to another.
  const cacheKey = `alerts-check:${user.id}`
  const cached = getCached<any>(cacheKey)
  if (cached) return cached

  try {
    const results = await checkAlerts(user.id, event.context.cloudflare?.env)
    const body = {
      checked: results.length,
      triggered: results.filter(r => r.triggered).length,
      results,
    }
    setCache(cacheKey, body, 30_000)
    return body
  } catch (error: any) {
    throw apiError(500, 'upstreamError', { message: String(error?.message ?? 'unknown error') })
  }
})
