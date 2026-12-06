import { apiError } from '../../utils/apiError'
import { clientIp, setSessionCookie } from '../../utils/auth'
import { kvFor } from '../../../utils/auth/kv.ts'
import { AuthError, createSession, registerUser } from '../../../utils/auth/accounts.ts'
import { authAttempts } from '../../../utils/auth/rateLimit.ts'

export default defineEventHandler(async (event) => {
  const limit = authAttempts.hit(`register:${clientIp(event)}`)
  if (!limit.allowed) throw apiError(429, 'authRateLimited')

  const body = await readBody(event).catch(() => null)
  const kv = kvFor(event.context.cloudflare?.env)
  try {
    const user = await registerUser(kv, body?.username, body?.password)
    setSessionCookie(event, await createSession(kv, user))
    return user
  } catch (err) {
    if (err instanceof AuthError) throw apiError(err.code === 'usernameTaken' ? 409 : 400, err.code)
    throw err
  }
})
