import { toHttpError } from '../../utils/services'
import { requireUser } from '../../utils/auth'
import { checkAlerts } from '../../../utils/alerts'
import { createCache } from '../../../utils/cache'

// One entry per account, in its own cache so other routes cannot evict them.
const cache = createCache(500)

export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  // Cache per account: a shared key would hand one user's check results to another.
  const cacheKey = `alerts-check:${user.id}`
  const cached = cache.get<{ checked: number; triggered: number; results: unknown[] }>(cacheKey)
  if (cached) return cached

  try {
    const results = await checkAlerts(user.id, event.context.cloudflare?.env)
    const body = {
      checked: results.length,
      triggered: results.filter(r => r.triggered).length,
      results,
    }
    cache.set(cacheKey, body, 30_000)
    return body
  } catch (error) {
    toHttpError(error)
  }
})
