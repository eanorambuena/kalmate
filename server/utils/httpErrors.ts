// Maps a thrown error to the HTTP status and the body the client gets. Pure (no h3 globals).
import { DataError } from '../../utils/dataError.ts'
import type { EngineErrorCode, ErrorParams } from '../../utils/pipeline/errors'
import { InputError } from './validate.ts'

export interface HttpErrorSpec {
  status: number
  code: EngineErrorCode
  params?: ErrorParams
  /** The real error, for server-side logs only. Set only for unexpected errors. */
  internal?: unknown
}

export function httpErrorSpec(err: unknown): HttpErrorSpec {
  if (err instanceof InputError) return { status: 400, code: err.code, params: err.params }
  if (err instanceof DataError) return { status: err.status, code: 'upstreamError', params: { message: err.message } }
  // Anything else may carry internal detail (paths, SQL, upstream bodies): the client gets a generic text.
  return { status: 500, code: 'upstreamError', params: { message: 'Unexpected server error' }, internal: err }
}
