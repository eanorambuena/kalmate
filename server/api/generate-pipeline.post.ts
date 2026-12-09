import { generateWithLLM } from '../../utils/pipeline/llm'
import { createBudget, limitsFromEnv, type Budget } from '../../utils/pipeline/groqBudget'
import { apiError } from '../utils/apiError'
import { clientIp } from '../utils/auth'
import { createRateLimiter } from '../../utils/auth/rateLimit'
import { pipelineErrorStatus } from '../utils/pipelineStatus'
import { InputError } from '../utils/validate'
import { PIPELINE_BODY_MAX_BYTES, pipelineQueryFromRaw } from '../utils/pipelineBody'
import { sessionPlan } from '../utils/pipelineRun'
import { consumeAiQuota } from '../../utils/billing/aiQuota'
import { kvFor } from '../../utils/auth/kv'
import { accountDbFor } from '../../utils/auth/users'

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

  // Without an AI key nothing is generated here (the client builds the plan locally), so nothing is counted.
  if (!process.env.GROQ_API_KEY) throw apiError(pipelineErrorStatus('aiNotConfigured'), 'aiNotConfigured')

  // Daily quota by plan. The plan comes from the session on the server, never from the client.
  // Counted only for well-formed requests that reach this point, before the AI call is made.
  const env = event.context?.cloudflare?.env
  const session = await sessionPlan(getRequestHeader(event, 'cookie'), kvFor(env), accountDbFor(env))
  const caller = session.account ? `user:${session.account.id}` : `ip:${clientIp(event)}`
  const quota = await consumeAiQuota(kvFor(env), caller, session.plan)
  setResponseHeader(event, 'X-AI-Quota-Limit', quota.limit)
  setResponseHeader(event, 'X-AI-Quota-Remaining', Math.max(0, quota.limit - quota.used))
  if (!quota.allowed) {
    setResponseHeader(event, 'Retry-After', quota.resetSeconds)
    throw apiError(429, 'aiQuotaReached', { limit: quota.limit, plan: session.plan })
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
