import { InputError, PIPELINE_QUERY_MAX, pipelineQuery } from './validate.ts'

/** A 2000-character query fits well inside 16 KB even with JSON escapes. */
export const PIPELINE_BODY_MAX_BYTES = 16 * 1024

/**
 * Turns the raw request body into a pipeline query. Oversized bodies (declared or measured, since
 * chunked uploads carry no Content-Length) are `queryTooLong`; invalid JSON is a validation error.
 */
export function pipelineQueryFromRaw(raw: Uint8Array | string | undefined, declaredLength = 0): string {
  const tooLong = () => new InputError('queryTooLong', { max: PIPELINE_QUERY_MAX })
  if (declaredLength > PIPELINE_BODY_MAX_BYTES) throw tooLong()
  const bytes = typeof raw === 'string' ? new TextEncoder().encode(raw) : raw
  if (bytes && bytes.byteLength > PIPELINE_BODY_MAX_BYTES) throw tooLong()
  let body: unknown
  try {
    body = bytes && bytes.byteLength ? JSON.parse(new TextDecoder().decode(bytes)) : undefined
  } catch {
    body = undefined
  }
  return pipelineQuery(body)
}
