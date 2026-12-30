// "Sign in with Google": checks the ID token that Google's button hands to the page.
// Only the public client id is needed; there is no client secret anywhere.
// The nonce ties each token to one browser of this site, so a token issued to another app
// that shares the OAuth client, or an old one, is refused.

export const GOOGLE_CERTS_URL = 'https://www.googleapis.com/oauth2/v3/certs'
export const GOOGLE_NONCE_COOKIE = 'kalmate-gnonce'
export const GOOGLE_NONCE_TTL_SECONDS = 15 * 60

export interface GoogleIdentity {
  /** Google's stable account id. The only thing stored about the Google account. */
  sub: string
  /** Used once to suggest a username; never stored. */
  email: string | null
}

export type GoogleKey = JsonWebKey & { kid?: string }
export type FetchKeys = (kid: string) => Promise<GoogleKey | null>

const fromBase64Url = (text: string) =>
  Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))
const jsonPart = (text: string) => JSON.parse(new TextDecoder().decode(fromBase64Url(text)))

/** Google's signing keys, cached for as long as Google says and refetched when an unknown one appears. */
export function googleKeys(url = GOOGLE_CERTS_URL, fetcher: typeof fetch = fetch, now: () => number = Date.now): FetchKeys {
  let cache: { until: number; asked: number; keys: GoogleKey[] } = { until: 0, asked: 0, keys: [] }
  return async (kid) => {
    const find = () => cache.keys.find(k => k.kid === kid) ?? null
    const t = now()
    if ((t > cache.until || !find()) && t - cache.asked > 60_000) {
      cache.asked = t
      const res = await fetcher(url)
      if (!res.ok) throw new Error(`google certs ${res.status}`)
      const maxAge = Number(/max-age=(\d+)/.exec(res.headers.get('cache-control') ?? '')?.[1] ?? 3600)
      cache = { until: t + maxAge * 1000, asked: t, keys: ((await res.json()) as { keys: GoogleKey[] }).keys }
    }
    return find()
  }
}

/** The identity inside a valid Google ID token for this client and nonce, or null. */
export async function verifyGoogleIdToken(
  token: unknown,
  opts: { clientId: string; nonce: string; keys: FetchKeys; now?: number },
): Promise<GoogleIdentity | null> {
  if (!opts.clientId || !opts.nonce || typeof token !== 'string' || token.length > 4096) return null
  const parts = token.split('.')
  if (parts.length !== 3) return null
  const [head, body, signature] = parts as [string, string, string]
  let header: any
  let claims: any
  let sig: Uint8Array
  try {
    header = jsonPart(head)
    claims = jsonPart(body)
    sig = fromBase64Url(signature)
  } catch {
    return null
  }
  if (header?.alg !== 'RS256' || typeof header.kid !== 'string') return null
  const jwk = await opts.keys(header.kid)
  if (!jwk) return null
  const key = await crypto.subtle.importKey(
    'jwk', { kty: jwk.kty, n: jwk.n, e: jwk.e }, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify'],
  )
  const signed = new TextEncoder().encode(`${head}.${body}`)
  if (!await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, sig as BufferSource, signed)) return null
  const seconds = (opts.now ?? Date.now()) / 1000
  if (
    claims?.aud !== opts.clientId
    || (claims.iss !== 'accounts.google.com' && claims.iss !== 'https://accounts.google.com')
    || !(claims.exp > seconds)
    || !(claims.iat < seconds + 300)
    || claims.nonce !== opts.nonce
    || typeof claims.sub !== 'string' || !/^\d{1,255}$/.test(claims.sub)
  ) return null
  const email = typeof claims.email === 'string' && claims.email_verified === true ? claims.email : null
  return { sub: claims.sub, email }
}
