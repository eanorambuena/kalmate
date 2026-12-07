// Response headers for /api/screener. Pure (no h3 globals) so it can be unit tested.
import { SYMBOL_PATTERN } from './validate.ts'

/** Longest value sent in x-screener-missing, in characters. */
export const SCREENER_MISSING_HEADER_MAX = 200

export interface ScreenerHeaderInput {
  partial: boolean
  missing: string[]
  mcapPartial: boolean
}

/**
 * A full screen may be shared for a minute. A partial one (Yahoo failed for some symbols,
 * or market caps were skipped) must not be stored by shared caches, so the next viewer retries.
 */
export function screenerHeaders(result: ScreenerHeaderInput): Record<string, string> {
  if (!result.partial) return { 'cache-control': 'public, max-age=60' }

  const headers: Record<string, string> = {
    'cache-control': 'no-store',
    'x-screener-partial': 'true',
  }
  if (result.mcapPartial) headers['x-screener-mcap-partial'] = 'true'

  // Only well-formed symbols go into a header, whole, up to the length cap.
  const symbols: string[] = []
  let length = 0
  for (const symbol of result.missing) {
    if (!SYMBOL_PATTERN.test(symbol)) continue
    const next = length + (symbols.length > 0 ? 1 : 0) + symbol.length
    if (next > SCREENER_MISSING_HEADER_MAX) break
    symbols.push(symbol)
    length = next
  }
  if (symbols.length > 0) headers['x-screener-missing'] = symbols.join(',')
  return headers
}
