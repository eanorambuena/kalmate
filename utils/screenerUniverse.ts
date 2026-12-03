/**
 * Fixed symbol lists for screener presets. Yahoo's free-text search returns
 * funds and ETFs for phrases like "stock market", so presets use curated lists.
 */
export const SCREENER_UNIVERSES: Record<string, string[]> = {
  'stock market': ['AAPL', 'MSFT', 'NVDA', 'AMZN', 'GOOGL', 'META', 'TSLA', 'BRK-B', 'JPM', 'V', 'UNH', 'XOM', 'JNJ', 'WMT', 'PG', 'MA', 'HD', 'CVX', 'KO', 'PEP', 'COST', 'BAC', 'NFLX', 'DIS', 'SQM', 'BCH', 'BSAC', 'ENIC'],
  'technology stocks': ['AAPL', 'MSFT', 'NVDA', 'GOOGL', 'META', 'AVGO', 'ORCL', 'CRM', 'AMD', 'ADBE', 'INTC', 'CSCO', 'QCOM', 'TXN', 'IBM', 'NOW'],
  'dividend stocks': ['KO', 'PEP', 'JNJ', 'PG', 'XOM', 'CVX', 'T', 'VZ', 'MO', 'PM', 'ABBV', 'MMM', 'O', 'IBM', 'BCH', 'ENIC'],
  'growth stocks': ['NVDA', 'TSLA', 'AMZN', 'META', 'NFLX', 'SHOP', 'CRWD', 'PLTR', 'SNOW', 'UBER', 'MELI', 'NOW', 'AMD', 'PANW'],
}

/** The curated list for a preset query, or null to fall back to search. */
export function universeFor(query: string): string[] | null {
  return SCREENER_UNIVERSES[query.trim().toLowerCase()] ?? null
}

/** Market cap from price and share count, when the quote lacks one. */
export function marketCapFrom(price: number | undefined, shares: number | null | undefined): number {
  return price && shares && shares > 0 ? price * shares : 0
}
