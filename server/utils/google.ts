// Server settings for Google sign-in. The button stays hidden until GOOGLE_CLIENT_ID is set.
import { GOOGLE_CERTS_URL, googleKeys, type FetchKeys } from '../../utils/auth/google.ts'

export function googleClientId(event: any): string {
  return String(event.context?.cloudflare?.env?.GOOGLE_CLIENT_ID ?? process.env.GOOGLE_CLIENT_ID ?? '')
}

let keys: FetchKeys | null = null

export function signingKeys(): FetchKeys {
  // Only tests may point at another key server, the same switch the fake payment provider uses.
  const testing = process.env.BILLING_ENV === 'test' || process.env.BILLING_ENV === 'dev'
  keys ??= googleKeys((testing && process.env.GOOGLE_CERTS_URL) || GOOGLE_CERTS_URL)
  return keys
}
