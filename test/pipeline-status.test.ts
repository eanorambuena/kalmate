import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { pipelineErrorStatus } from '../server/utils/pipelineStatus.ts'
import { ENGINE_ERROR_CODES } from '../utils/pipeline/errors.ts'

describe('generate-pipeline HTTP status per errorCode', () => {
  it('maps the documented codes', () => {
    assert.equal(pipelineErrorStatus('aiNotConfigured'), 503)
    assert.equal(pipelineErrorStatus('aiRateLimited'), 429)
    assert.equal(pipelineErrorStatus('aiRateLimitedWait'), 429)
    assert.equal(pipelineErrorStatus('describePipeline'), 400)
    assert.equal(pipelineErrorStatus('queryTooLong'), 400)
    for (const code of ['aiTimeout', 'aiUnreachable', 'aiServiceError', 'aiNoJson', 'aiInvalidPlan', 'aiNoModel'] as const) {
      assert.equal(pipelineErrorStatus(code), 502, code)
    }
  })

  it('every AI error code has an explicit 4xx/5xx status', () => {
    for (const code of ENGINE_ERROR_CODES.filter(c => c.startsWith('ai') || c === 'describePipeline' || c === 'queryTooLong')) {
      const status = pipelineErrorStatus(code)
      assert.ok(status >= 400 && status < 600, `${code} -> ${status}`)
    }
  })
})
