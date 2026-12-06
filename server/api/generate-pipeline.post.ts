import { generateWithLLM } from '../../utils/pipeline/llm'
import { createBudget, limitsFromEnv, type Budget } from '../../utils/pipeline/groqBudget'
import { apiError } from '../utils/apiError'
import { pipelineErrorStatus } from '../utils/pipelineStatus'
import { InputError, PIPELINE_QUERY_MAX, pipelineQuery } from '../utils/validate'

const MAX_BODY_BYTES = 16 * 1024

// One budget per server instance, created on the first request because on
// Cloudflare process.env is only backed by the env bindings during a request.
// It is per instance, not global: see docs/groq-rate-limits.md.
let budget: Budget | undefined

export default defineEventHandler(async (event) => {
  budget ??= createBudget({ override: limitsFromEnv(process.env) })

  // A 2000-character query fits well inside 16 KB even with JSON escapes; refuse larger bodies before buffering them.
  const declared = Number(getRequestHeader(event, 'content-length') ?? 0)
  if (declared > MAX_BODY_BYTES) throw apiError(400, 'queryTooLong', { max: PIPELINE_QUERY_MAX })

  const body = await readBody(event)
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
