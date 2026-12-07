/**
 * Collapses `.` and `..` segments in a path, keeping empty segments so `//` stays visible.
 * `/..//evil.com` becomes `//evil.com`, which the caller then rejects.
 */
function normalizePath(path: string): string {
  const out: string[] = []
  for (const seg of path.split('/')) {
    if (seg === '.') continue
    if (seg === '..') {
      if (out.length > 1) out.pop()
      continue
    }
    out.push(seg)
  }
  return out.join('/')
}

/**
 * Returns `value` when it is a same-site relative path (`/terminal/pricing?x=1#top`), otherwise `fallback`.
 * Rejects absolute URLs, protocol-relative (`//host`), backslash tricks (`/\host`), control characters and
 * anything that does not resolve back to the same origin. The value is also percent-decoded and its dot
 * segments collapsed before the check, so `/.//host`, `/..//host` and `/%2e%2e//host` are rejected too.
 * Used for `?redirect=` after sign-in.
 */
export function safeRedirect(value: unknown, fallback = '/terminal/portfolio'): string {
  if (typeof value !== 'string' || value.length === 0 || value.length > 512) return fallback
  if (!value.startsWith('/') || value.startsWith('//') || value.startsWith('/\\')) return fallback
  if (/[\u0000-\u001f\u007f\\]/.test(value)) return fallback

  let decoded: string
  try {
    decoded = decodeURIComponent(value)
  } catch {
    return fallback
  }
  if (/[\u0000-\u001f\u007f\\]/.test(decoded)) return fallback
  const cut = decoded.search(/[?#]/)
  const decodedPath = cut === -1 ? decoded : decoded.slice(0, cut)
  const normalized = normalizePath(decodedPath)
  if (!normalized.startsWith('/') || normalized.startsWith('//')) return fallback

  const base = 'https://same-site.invalid'
  try {
    const url = new URL(value, base)
    if (url.origin !== base) return fallback
    return `${url.pathname}${url.search}${url.hash}`
  } catch {
    return fallback
  }
}
