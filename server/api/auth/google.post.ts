import { apiError } from '../../utils/apiError'
import { clientIp, requireUser, setSessionCookie } from '../../utils/auth'
import { googleClientId, signingKeys } from '../../utils/google'
import { kvFor } from '../../../utils/auth/kv.ts'
import { accountDbFor } from '../../../utils/auth/users.ts'
import { AuthError, createSession, linkGoogle, signInWithGoogle } from '../../../utils/auth/accounts.ts'
import { GOOGLE_NONCE_COOKIE, verifyGoogleIdToken } from '../../../utils/auth/google.ts'
import { startTrial } from '../../../utils/billing/trial.ts'
import { authAttempts } from '../../../utils/auth/rateLimit.ts'

/**
 * Signs in (creating the account on first use), or with `link: true` adds Google to the signed-in account.
 * The nonce cookie is SameSite=Lax, so another site cannot post a token on a visitor's behalf.
 */
export default defineEventHandler(async (event) => {
  const limit = authAttempts.hit(`google:${clientIp(event)}`)
  if (!limit.allowed) throw apiError(429, 'authRateLimited')

  const body = await readBody(event).catch(() => null)
  const identity = await verifyGoogleIdToken(body?.credential, {
    clientId: googleClientId(event),
    nonce: getCookie(event, GOOGLE_NONCE_COOKIE) ?? '',
    keys: signingKeys(),
  })
  if (!identity) throw apiError(401, 'googleFailed')
  deleteCookie(event, GOOGLE_NONCE_COOKIE, { path: '/' })

  const env = event.context.cloudflare?.env
  const db = accountDbFor(env)
  try {
    if (body?.link === true) {
      const account = await requireUser(event)
      await linkGoogle(db, account, identity.sub)
      return account
    }
    const kv = kvFor(env)
    const { user, created } = await signInWithGoogle(db, identity)
    if (created && process.env.TRIAL_DISABLED !== '1') await startTrial(kv, user.id)
    setSessionCookie(event, await createSession(kv, user))
    return user
  } catch (err) {
    if (err instanceof AuthError) throw apiError(409, err.code)
    throw err
  }
})
