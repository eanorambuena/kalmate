// Upgrade-funnel counts for the owner. Needs `Authorization: Bearer <METRICS_TOKEN>`; without a
// configured token (16+ characters) the route always answers 404, so it stays hidden.
import { createError, getHeader, getQuery } from 'h3'
import { kvFor } from '../../../utils/auth/kv.ts'
import { metricsAuthorized, readFunnel } from '../../../utils/metrics/funnel.ts'

export default defineEventHandler(async (event) => {
  const env = event.context?.cloudflare?.env
  const token = (env?.METRICS_TOKEN ?? process.env.METRICS_TOKEN) as string | undefined
  if (!metricsAuthorized(getHeader(event, 'authorization'), token)) {
    throw createError({ statusCode: 404, statusMessage: 'Not found' })
  }
  setResponseHeader(event, 'Cache-Control', 'no-store')
  const days = Number(getQuery(event).days ?? 30)
  return readFunnel(kvFor(env), days)
})
