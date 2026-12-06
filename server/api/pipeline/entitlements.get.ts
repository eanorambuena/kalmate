import { entitlementsFor, sessionPlan } from '../../utils/pipelineRun'
import { kvFor } from '../../../utils/auth/kv.ts'
import { accountDbFor } from '../../../utils/auth/users.ts'

/** The plan and the nodes and templates it may use, as the server enforces them. Session-scoped, so never cached. */
export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'Cache-Control', 'private, no-store')
  const env = event.context?.cloudflare?.env
  const session = await sessionPlan(getRequestHeader(event, 'cookie'), kvFor(env), accountDbFor(env))
  return entitlementsFor(session.plan)
})
