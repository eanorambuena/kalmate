import { kvFor } from '../../../utils/auth/kv.ts'
import { accountPlanFor, lookupSession, readSessionCookie } from '../../../utils/auth/accounts.ts'
import { accountDbFor } from '../../../utils/auth/users.ts'
import { effectivePlan } from '../../../utils/billing/trial.ts'

/** The signed-in account and its plan (Pro during a free trial), or `user: null` (not a 401, so pages can ask without an error). */
export default defineEventHandler(async (event) => {
  const env = event.context.cloudflare?.env
  const kv = kvFor(env)
  const account = await lookupSession(kv, readSessionCookie(event.node?.req?.headers?.cookie))
  if (!account) return { user: null }
  const { plan, trialEndsAt } = await effectivePlan(await accountPlanFor(accountDbFor(env), account), kv, account.id)
  return { user: { username: account.username, plan, trialEndsAt } }
})
