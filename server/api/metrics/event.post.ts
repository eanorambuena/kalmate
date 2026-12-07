// Records one upgrade-funnel step reported by the browser (see utils/metrics/funnel.ts). Only the
// client steps on the allowlist are accepted, and nothing about the visitor is stored.
import { createError, readBody } from 'h3'
import { kvFor } from '../../../utils/auth/kv.ts'
import { createRateLimiter } from '../../../utils/auth/rateLimit.ts'
import { isClientStep, recordStep } from '../../../utils/metrics/funnel.ts'
import { clientIp } from '../../utils/auth'

// The IP is only a key in this in-memory limiter; it is never written to storage.
const limiter = createRateLimiter({ max: 30, windowMs: 60_000 })

export default defineEventHandler(async (event) => {
  if (!limiter.hit(`metrics:${clientIp(event)}`).allowed) {
    throw createError({ statusCode: 429, statusMessage: 'Too many requests' })
  }
  const body = await readBody(event).catch(() => null) as { step?: unknown } | null
  if (!isClientStep(body?.step)) throw createError({ statusCode: 400, statusMessage: 'Unknown step' })
  await recordStep(kvFor(event.context?.cloudflare?.env), body.step)
  setResponseStatus(event, 204)
  return null
})
