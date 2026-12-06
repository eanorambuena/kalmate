/**
 * Returns `value` when it is a same-site relative path (`/terminal/pricing?x=1#top`), otherwise `fallback`.
 * Rejects absolute URLs, protocol-relative (`//host`), backslash tricks (`/\host`), control characters and
 * anything that does not resolve back to the same origin. Used for `?redirect=` after sign-in.
 */
export function safeRedirect(value: unknown, fallback = '/terminal/portfolio'): string {
  if (typeof value !== 'string' || value.length === 0 || value.length > 512) return fallback
  if (!value.startsWith('/') || value.startsWith('//') || value.startsWith('/\\')) return fallback
  if (/[\u0000-\u001f\u007f\\]/.test(value)) return fallback
  const base = 'https://same-site.invalid'
  try {
    const url = new URL(value, base)
    if (url.origin !== base) return fallback
    return `${url.pathname}${url.search}${url.hash}`
  } catch {
    return fallback
  }
}
