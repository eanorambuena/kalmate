import { formatEngineError, type EngineErrorCode, type ErrorParams } from '../../utils/pipeline/errors'

/** HTTP error with the English text as statusMessage and a stable `data.code` the UI translates. */
export function apiError(statusCode: number, code: EngineErrorCode, params?: ErrorParams) {
  return createError({
    statusCode,
    statusMessage: formatEngineError(code, params),
    data: { code, ...(params ? { params } : {}) },
  })
}
