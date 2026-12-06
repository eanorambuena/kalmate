import type { QuoteData } from '~/utils/types'

/** Same batch ceiling the quote route enforces (MAX_QUOTE_SYMBOLS in utils/yahoo.ts). */
const QUOTE_BATCH = 40

/**
 * Live quotes for a list of symbols, keyed by symbol. Requests are batched through /api/quote;
 * a failed batch is skipped so the other symbols still resolve.
 */
export async function fetchBatchQuotes(symbols: string[]): Promise<Record<string, QuoteData>> {
  const unique = [...new Set(symbols)]
  const out: Record<string, QuoteData> = {}
  for (let i = 0; i < unique.length; i += QUOTE_BATCH) {
    const batch = unique.slice(i, i + QUOTE_BATCH)
    try {
      const data = await $fetch<QuoteData | QuoteData[]>('/api/quote', { query: { symbols: batch.join(',') } })
      for (const q of Array.isArray(data) ? data : [data]) {
        if (q && typeof q.symbol === 'string') out[q.symbol] = q
      }
    } catch (e) {
      console.warn('Quote batch failed', e)
    }
  }
  return out
}
