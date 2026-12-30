// Request-side account helpers: the session guard and the session cookie.
// The userId this returns is the only identity a route may use to scope data.
import { apiError } from './apiError'
import { kvFor } from '../../utils/auth/kv.ts'
import { planCookieClearHeader } from '../../utils/billing/planStorage.ts'
import {
  lookupSession, readSessionCookie, SESSION_COOKIE, SESSION_TTL_SECONDS, type AccountUser,
} from '../../utils/auth/accounts.ts'

/** The signed-in account, or a 401. Call first in every route that touches per-account data. */
export async function requireUser(event: any): Promise<AccountUser> {
  const token = readSessionCookie(event.node?.req?.headers?.cookie ?? event.headers?.get?.('cookie'))
  const user = await lookupSession(kvFor(event.context?.cloudflare?.env), token)
  if (!user) throw apiError(401, 'authRequired')
  return user
}

export function isHttpsRequest(event: any): boolean {
  const proto = event.node?.req?.headers?.['x-forwarded-proto'] ?? event.headers?.get?.('x-forwarded-proto')
  if (proto) return String(proto).split(',')[0]!.trim() === 'https'
  return String(event.node?.req?.socket?.encrypted ?? false) === 'true'
}

function cookieOptions(event: any) {
  return {
    httpOnly: true,
    // Secure whenever the page itself was loaded over https (Cloudflare Pages); plain http in local dev.
    secure: isHttpsRequest(event),
    sameSite: 'lax' as const,
    path: '/',
  }
}

export function setSessionCookie(event: any, token: string) {
  setCookie(event, SESSION_COOKIE, token, { ...cookieOptions(event), maxAge: SESSION_TTL_SECONDS })
}

export function clearSessionCookie(event: any) {
  setCookie(event, SESSION_COOKIE, '', { ...cookieOptions(event), maxAge: 0 })
}

/** Expires the client-set plan mirror too, so a signed-out browser never keeps the account's Pro claim. */
export function clearPlanCookie(event: any) {
  appendResponseHeader(event, 'set-cookie', planCookieClearHeader(isHttpsRequest(event)))
}

/**
 * The caller's address for rate limiting. On Cloudflare `cf-connecting-ip` is set by the edge and
 * cannot be forged by the client; `x-forwarded-for` is client-controlled, so it is used only when
 * that header is absent (local dev).
 */
export function clientIp(event: any): string {
  const cf = event.node?.req?.headers?.['cf-connecting-ip'] ?? event.headers?.get?.('cf-connecting-ip')
  if (cf) return String(cf).trim()
  return getRequestIP(event, { xForwardedFor: false }) ?? 'unknown'
}
