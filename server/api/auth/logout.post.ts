import { clearPlanCookie, clearSessionCookie } from '../../utils/auth'
import { kvFor } from '../../../utils/auth/kv.ts'
import { destroySession, readSessionCookie } from '../../../utils/auth/accounts.ts'

export default defineEventHandler(async (event) => {
  const token = readSessionCookie(event.node?.req?.headers?.cookie)
  await destroySession(kvFor(event.context.cloudflare?.env), token)
  clearSessionCookie(event)
  clearPlanCookie(event)
  return { success: true }
})
