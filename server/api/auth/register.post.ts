import { apiError } from '../../utils/apiError'
import { clientIp, setSessionCookie } from '../../utils/auth'
import { kvFor } from '../../../utils/auth/kv.ts'
import { accountDbFor } from '../../../utils/auth/users.ts'
import { AuthError, createSession, registerUser } from '../../../utils/auth/accounts.ts'
import { startTrial } from '../../../utils/billing/trial.ts'
import { authAttempts } from '../../../utils/auth/rateLimit.ts'

export default defineEventHandler(async (event) => {
  const limit = authAttempts.hit(`register:${clientIp(event)}`)
  if (!limit.allowed) throw apiError(429, 'authRateLimited')

  const body = await readBody(event).catch(() => null)
  const env = event.context.cloudflare?.env
  const db = accountDbFor(env)
  try {
    const user = await registerUser(db, body?.username, body?.password)
    const kv = kvFor(env)
    // e2e runs the Free gates on fresh accounts, so its server turns the trial off.
    if (process.env.TRIAL_DISABLED !== '1') await startTrial(kv, user.id)
    setSessionCookie(event, await createSession(kv, user))
    return user
  } catch (err) {
    if (err instanceof AuthError) throw apiError(err.code === 'usernameTaken' ? 409 : 400, err.code)
    throw err
  }
})
