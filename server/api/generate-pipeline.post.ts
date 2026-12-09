import { generateWithLLM } from '../../utils/pipeline/llm'
import { createBudget, limitsFromEnv, type Budget } from '../../utils/pipeline/groqBudget'
import { apiError } from '../utils/apiError'
import { clientIp } from '../utils/auth'
import { createRateLimiter } from '../../utils/auth/rateLimit'
import { pipelineErrorStatus } from '../utils/pipelineStatus'
import { InputError } from '../utils/validate'
import { PIPELINE_BODY_MAX_BYTES, pipelineQueryFromRaw } from '../utils/pipelineBody'

// One budget per server instance, created on the first request because on
// Cloudflare process.env is only backed by the env bindings during a request.
// It is per instance, not global: see docs/groq-rate-limits.md.
let budget: Budget | undefined

// Per-caller brake so one client cannot drain the shared Groq budget. Counts per isolate only.
const callers = createRateLimiter({ max: 10, windowMs: 60_000 })

export default defineEventHandler(async (event) => {
  budget ??= createBudget({ override: limitsFromEnv(process.env) })

  const limit = callers.hit(`gen:${clientIp(event)}`)
  if (!limit.allowed) {
    setResponseHeader(event, 'Retry-After', limit.retryAfterSeconds)
    throw apiError(429, 'aiRateLimitedWait', { seconds: limit.retryAfterSeconds })
  }

  // Refuse a declared oversized body before buffering it; the helper also measures the raw body (chunked uploads).
  const declared = Number(getRequestHeader(event, 'content-length') ?? 0)
  let query: string
  try {
    query = pipelineQueryFromRaw(declared > PIPELINE_BODY_MAX_BYTES ? undefined : await readRawBody(event, false), declared)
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
