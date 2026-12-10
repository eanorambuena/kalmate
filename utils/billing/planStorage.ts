/**
 * The legacy client-side plan mirror (`kalmate-plan` cookie). The plan now comes only from the server
 * session, so nothing writes this cookie any more; logout still expires it so an old browser never keeps
 * a stale Pro claim.
 */
export const PLAN_COOKIE = 'kalmate-plan'

/** `Set-Cookie` value that expires the plan mirror. */
export function planCookieClearHeader(secure = false): string {
  return `${PLAN_COOKIE}=; Path=/; Max-Age=0; SameSite=Lax${secure ? '; Secure' : ''}`
}
