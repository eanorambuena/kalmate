import { apiError } from '../../utils/apiError'
import { clientIp } from '../../utils/auth'
import { servicesFor } from '../../utils/services'
import { PIPELINE_RUN_LIMITS, runPipelineRequest, sessionPlan } from '../../utils/pipelineRun'
import { kvFor } from '../../../utils/auth/kv.ts'
import { accountDbFor } from '../../../utils/auth/users.ts'

/**
 * Runs a pipeline on the server. The plan comes from the session, never from the client: a Free
 * caller (including a signed-out one) gets 403 PRO_REQUIRED for any Pro node and nothing runs.
 */
export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'Cache-Control', 'private, no-store')
  // Refuse on the declared length before reading a byte. A missing or malformed length is refused too, so the body is always bounded.
  const header = getRequestHeader(event, 'content-length')
  if (!header || !/^\d+$/.test(header)) throw createError({ statusCode: 411, statusMessage: 'Content-Length required' })
  if (Number(header) > PIPELINE_RUN_LIMITS.bodyBytes) throw apiError(400, 'bodyTooLarge', { max: PIPELINE_RUN_LIMITS.bodyBytes })

  const body = await readBody(event)
  if (JSON.stringify(body ?? null).length > PIPELINE_RUN_LIMITS.bodyBytes) {
    throw apiError(400, 'bodyTooLarge', { max: PIPELINE_RUN_LIMITS.bodyBytes })
  }

  const env = event.context?.cloudflare?.env
  const session = await sessionPlan(getRequestHeader(event, 'cookie'), kvFor(env), accountDbFor(env))
  const rateKey = session.account ? `user:${session.account.id}` : `ip:${clientIp(event)}`

  const outcome = await runPipelineRequest(body, {
    plan: session.plan,
    rateKey,
    data: () => servicesFor(event),
  })
  if (outcome.status === 200) return outcome.body
  if (outcome.retryAfter) setResponseHeader(event, 'Retry-After', outcome.retryAfter)
  throw createError({ statusCode: outcome.status, statusMessage: outcome.message, data: outcome.data })
})
