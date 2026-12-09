import type { EngineErrorCode } from '../../utils/pipeline/errors'

/**
 * HTTP status for a failed generate-pipeline result. The UI reads the status through $fetch
 * (non-2xx throws) and falls back to its local generator, so the status is informational for clients.
 */
export function pipelineErrorStatus(code: EngineErrorCode): number {
  switch (code) {
    case 'aiNotConfigured': return 503
    case 'aiRateLimited':
    case 'aiRateLimitedWait': return 429
    case 'aiQuotaReached': return 429
    case 'describePipeline':
    case 'queryTooLong': return 400
    default: return 502
  }
}
