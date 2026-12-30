// Browser/CDN cache lifetimes for public market-data GET endpoints. Pure so it can be unit tested.
// Only data that is the same for every visitor is listed; nothing per-account (alerts, portfolio, auth, billing).
// Lifetimes stay at or below the server-side store TTLs in utils/providers/services.ts.

const PUBLIC_API_MAX_AGE: Record<string, number> = {
  '/api/quote': 15,
  '/api/history': 120,
  '/api/closes': 900,
  '/api/search': 300,
  '/api/news': 120,
  '/api/kalman': 120,
  '/api/fundamentals': 600,
  '/api/fundamentals/history': 600,
  '/api/indicadores-chile': 300,
}

/**
 * Cache-Control for a finished response, or null to leave it alone.
 * Only successful GETs without a handler-set Cache-Control get one, so errors and partial results are never stored.
 */
export function apiCacheControl(method: string, path: string, status: number, existing?: string | null): string | null {
  if (method !== 'GET' || status !== 200 || existing) return null
  const pathname = path.split('?')[0]!.replace(/\/+$/, '')
  const maxAge = PUBLIC_API_MAX_AGE[pathname]
  if (!maxAge) return null
  return `public, max-age=${maxAge}, stale-while-revalidate=${maxAge * 2}`
}
