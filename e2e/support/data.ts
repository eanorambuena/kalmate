// Deterministic fixtures for the offline e2e suite. No randomness, no wall clock.

export interface Holding { id: string; symbol: string; shares: number; avgPrice: number; createdAt: string }
export interface AlertRow {
  id: string
  symbol: string
  type: 'above' | 'below'
  targetPrice: number
  triggered: boolean
  createdAt: string
}

/** Last trading day of the fixture history (unix seconds, 2026-12-04 00:00 UTC). */
export const LAST_DAY = Date.UTC(2026, 11, 4) / 1000
const DAY = 86_400

function hash(s: string): number {
  let h = 0
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0
  return h
}

export function basePrice(symbol: string): number {
  return 50 + (hash(symbol) % 45000) / 100
}

const round2 = (n: number) => Math.round(n * 100) / 100

export function quoteFor(symbol: string) {
  const price = round2(basePrice(symbol))
  const change = ((hash(symbol + 'c') % 600) - 250) / 100
  const prev = round2(price - change)
  return {
    symbol,
    shortName: `${symbol} Test Corp`,
    longName: `${symbol} Test Corporation`,
    regularMarketPrice: price,
    regularMarketChange: change,
    regularMarketChangePercent: round2((change / prev) * 100),
    regularMarketPreviousClose: prev,
    regularMarketOpen: prev,
    regularMarketDayHigh: round2(price + 2),
    regularMarketDayLow: round2(price - 2),
    regularMarketVolume: 12_345_678,
    marketCap: 2_500_000_000_000,
    fiftyTwoWeekHigh: round2(price * 1.2),
    fiftyTwoWeekLow: round2(price * 0.8),
    currency: /\.SN$/.test(symbol) ? 'CLP' : 'USD',
    exchangeName: 'NMS',
    quoteType: 'EQUITY',
  }
}

const RANGE_POINTS: Record<string, number> = { '1d': 78, '5d': 40, '1mo': 22, '3mo': 64, '6mo': 126, '1y': 252, '5y': 1260 }

/** Candles ending on LAST_DAY. Intraday ranges step by 5m / 1h, the rest by one day. */
export function historyFor(symbol: string, range: string, interval = '1d') {
  const n = RANGE_POINTS[range] ?? 252
  const step = interval === '5m' ? 300 : interval === '1h' ? 3600 : DAY
  const base = basePrice(symbol)
  const waveAt = (i: number) => Math.sin(i / 9) * base * 0.04 + Math.sin(i / 23) * base * 0.06 + (i / n) * base * 0.15
  // Anchor the last close to the quote price so the chart's last point agrees with the page header.
  const anchor = waveAt(n - 1)
  const out = []
  for (let i = 0; i < n; i++) {
    const t = LAST_DAY - (n - 1 - i) * step
    const close = round2(base + waveAt(i) - anchor)
    const open = round2(close - Math.sin(i) * 0.8)
    out.push({
      timestamp: t,
      open,
      high: round2(Math.max(open, close) + 1.1),
      low: round2(Math.min(open, close) - 1.1),
      close,
      volume: 1_000_000 + (i % 7) * 10_000,
    })
  }
  return out
}

export function kalmanFor(symbol: string) {
  const h = historyFor(symbol, '1y')
  const prices = h.map(c => c.close)
  const timestamps = h.map(c => c.timestamp)
  const smoothed = prices.map((_, i) => {
    const w = prices.slice(Math.max(0, i - 4), i + 1)
    return round2(w.reduce((a, b) => a + b, 0) / w.length)
  })
  const last = prices[prices.length - 1]!
  const predicted = Array.from({ length: 15 }, (_, i) => round2(last + i * 0.2))
  return {
    currency: /\.SN$/.test(symbol) ? 'CLP' : 'USD',
    symbol,
    timestamps,
    prices,
    smoothed,
    deviationPct: 0.0125,
    position: 'above',
    predicted,
    lower: predicted.map(p => p - 3),
    upper: predicted.map(p => p + 3),
    lastPrice: last,
    predictedPrice: predicted[predicted.length - 1],
    backtest: { skill: 0.12, hitRate: 0.55, coverage: 0.9, n: 120 },
  }
}

export const SEARCH_CATALOG = [
  { symbol: 'AAPL', shortname: 'Apple Inc.', exchange: 'NMS', quoteType: 'EQUITY' },
  { symbol: 'AMZN', shortname: 'Amazon.com, Inc.', exchange: 'NMS', quoteType: 'EQUITY' },
  { symbol: 'MSFT', shortname: 'Microsoft Corporation', exchange: 'NMS', quoteType: 'EQUITY' },
  { symbol: 'NVDA', shortname: 'NVIDIA Corporation', exchange: 'NMS', quoteType: 'EQUITY' },
]

export const NEWS = [
  { title: 'Markets close higher on test earnings', link: 'https://example.com/a', publisher: 'Test Wire', publishedDate: '2026-12-04T10:00:00Z', summary: 'Summary A' },
  { title: 'Chip makers rally in fixture trading', link: 'https://example.com/b', publisher: 'Test Wire', publishedDate: '2026-12-03T10:00:00Z', summary: 'Summary B' },
  { title: 'Oil slips as stocks hold steady', link: 'https://example.com/c', publisher: 'Test Wire', publishedDate: '2026-12-02T10:00:00Z', summary: 'Summary C' },
]

export const CHILE = [
  { codigo: 'uf', nombre: 'Unidad de fomento (UF)', unidad_medida: 'Pesos', fecha: '2026-12-04T03:00:00.000Z', valor: 39500 },
  { codigo: 'dolar', nombre: 'Dólar observado', unidad_medida: 'Pesos', fecha: '2026-12-04T03:00:00.000Z', valor: 940 },
  { codigo: 'ipc', nombre: 'Indice de Precios al Consumidor (IPC)', unidad_medida: 'Porcentaje', fecha: '2026-12-01T03:00:00.000Z', valor: 0.3 },
]

export function screenerRows() {
  return ['NVDA', 'AAPL', 'MSFT', 'AMZN'].map(s => quoteFor(s))
}
