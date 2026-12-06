import { kvFor } from '../../../utils/auth/kv.ts'
import { accountPlanFor, lookupSession, readSessionCookie } from '../../../utils/auth/accounts.ts'
import { accountDbFor } from '../../../utils/auth/users.ts'

/** The signed-in account and its stored plan, or `user: null` (not a 401, so pages can ask without an error). */
export default defineEventHandler(async (event) => {
  const env = event.context.cloudflare?.env
  const account = await lookupSession(kvFor(env), readSessionCookie(event.node?.req?.headers?.cookie))
  if (!account) return { user: null }
  return { user: { username: account.username, plan: await accountPlanFor(accountDbFor(env), account) } }
})
