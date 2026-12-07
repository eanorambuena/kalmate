import { createServices, type Services } from '../../utils/providers/services'
import { apiError } from './apiError'
import { tickerDb } from '../../utils/tickerStore'
import { httpErrorSpec } from './httpErrors.ts'

// One service graph per request; the storage backend is chosen here, not in routes.
export function servicesFor(event: any): Services {
  return createServices({ db: tickerDb(event) })
}

export function toHttpError(err: unknown): never {
  const spec = httpErrorSpec(err)
  if (spec.internal !== undefined) console.error('[api] unexpected error:', spec.internal)
  throw apiError(spec.status, spec.code, spec.params)
}
