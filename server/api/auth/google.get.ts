import { isHttpsRequest } from '../../utils/auth'
import { googleClientId } from '../../utils/google'
import { kvFor } from '../../../utils/auth/kv.ts'
import { accountDbFor } from '../../../utils/auth/users.ts'
import { lookupSession, readSessionCookie } from '../../../utils/auth/accounts.ts'
import { randomToken } from '../../../utils/auth/crypto.ts'
import { GOOGLE_NONCE_COOKIE, GOOGLE_NONCE_TTL_SECONDS } from '../../../utils/auth/google.ts'

/** What the page needs to draw Google's button: the public client id, a fresh nonce, and whether the signed-in account already has Google. */
export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'cache-control', 'private, no-store')
  const clientId = googleClientId(event)
  if (!clientId) return { clientId: null, nonce: null, linked: false }
  const env = event.context.cloudflare?.env
  const account = await lookupSession(kvFor(env), readSessionCookie(event.node?.req?.headers?.cookie))
  const linked = account ? await accountDbFor(env).users.hasGoogle(account.id) : false
  const nonce = randomToken(16)
  setCookie(event, GOOGLE_NONCE_COOKIE, nonce, {
    httpOnly: true, secure: isHttpsRequest(event), sameSite: 'lax', path: '/', maxAge: GOOGLE_NONCE_TTL_SECONDS,
  })
  return { clientId, nonce, linked }
})
