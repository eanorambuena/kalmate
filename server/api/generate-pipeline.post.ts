import { generateWithLLM } from '../../utils/pipeline/llm'
import { createBudget, limitsFromEnv, type Budget } from '../../utils/pipeline/groqBudget'
import { apiError } from '../utils/apiError'
import { clientIp } from '../utils/auth'
import { createRateLimiter } from '../../utils/auth/rateLimit'
import { pipelineErrorStatus } from '../utils/pipelineStatus'
import { InputError, PIPELINE_QUERY_MAX, pipelineQuery } from '../utils/validate'

const MAX_BODY_BYTES = 16 * 1024

// One budget per server instance, created on the first request because on
// Cloudflare process.env is only backed by the env bindings during a request.
// It is per instance, not global: see docs/groq-rate-limits.md.
let budget: Budget | undefined

// Per-caller brake so one client cannot drain the shared Groq budget. Counts per isolate only.
const callers = createRateLimiter({ max: 10, windowMs: 60_000 })

export default defineEventHandler(async (event) => {
  budget ??= createBudget({ override: limitsFromEnv(process.env) })

  // A 2000-character query fits well inside 16 KB even with JSON escapes; refuse larger bodies before buffering them.
  const limit = callers.hit(`gen:${clientIp(event)}`)
  if (!limit.allowed) {
    setResponseHeader(event, 'Retry-After', limit.retryAfterSeconds)
    throw apiError(429, 'aiRateLimitedWait', { seconds: limit.retryAfterSeconds })
  }

  const declared = Number(getRequestHeader(event, 'content-length') ?? 0)
  if (declared > MAX_BODY_BYTES) throw apiError(400, 'queryTooLong', { max: PIPELINE_QUERY_MAX })

  // Content-Length can be absent (chunked uploads), so measure the raw body too.
  const raw = await readRawBody(event, false)
  if (raw && raw.byteLength > MAX_BODY_BYTES) throw apiError(400, 'queryTooLong', { max: PIPELINE_QUERY_MAX })
  let body: unknown
  try {
    body = raw && raw.byteLength ? JSON.parse(new TextDecoder().decode(raw)) : undefined
  } catch {
    body = undefined
  }
  let query: string
  try {
    query = pipelineQuery(body)
  } catch (err) {
    if (err instanceof InputError) throw apiError(400, err.code, err.params)
    throw err
  }

  const model = process.env.GROQ_MODEL?.trim()
  const result = await generateWithLLM(query, {
    apiKey: process.env.GROQ_API_KEY,
    models: model ? [model] : undefined,
    budget,
  })
  if ('error' in result) {
    if (result.retryAfterSec) setResponseHeader(event, 'Retry-After', result.retryAfterSec)
    throw apiError(pipelineErrorStatus(result.errorCode), result.errorCode, result.errorParams)
  }
  return result
})
