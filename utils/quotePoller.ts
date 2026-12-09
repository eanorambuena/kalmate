export interface CategoryItem {
  symbol: string
  name: string
  price: number | null
  change: number | null
  changePercent: number | null
  /** ISO quote currency, or null when unknown. */
  currency?: string | null
}

export interface CategoryData {
  title: string
  items: CategoryItem[]
}

export function getAllMarketSymbols(markets: Record<string, { symbol: string; name: string }[]>): string[] {
  const seen = new Set<string>()
  const result: string[] = []
  for (const entries of Object.values(markets)) {
    for (const entry of entries) {
      if (!seen.has(entry.symbol)) {
        seen.add(entry.symbol)
        result.push(entry.symbol)
      }
    }
  }
  return result
}

export function distributeQuotes(
  quotes: any[],
  markets: Record<string, { symbol: string; name: string }[]>,
): CategoryData[] {
  const quoteMap = new Map<string, any>()
  if (Array.isArray(quotes)) {
    for (const q of quotes) {
      if (q?.symbol) quoteMap.set(q.symbol, q)
    }
  }

  return Object.entries(markets).map(([title, symbols]) => ({
    title,
    items: symbols.map(({ symbol, name }) => {
      const q = quoteMap.get(symbol)
      return {
        symbol,
        // Watchlist entries carry only the ticker; show the company name the quote returns.
        name: name === symbol && q?.longName ? q.longName : name,
        price: q?.regularMarketPrice ?? null,
        change: q?.regularMarketChange ?? null,
        changePercent: q?.regularMarketChangePercent ?? null,
        currency: q?.currency ?? null,
      }
    }),
  }))
}
