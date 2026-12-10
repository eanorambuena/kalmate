export interface QuoteData {
  symbol: string
  shortName?: string
  longName?: string
  regularMarketPrice: number
  /** null when Yahoo gives no previous close to compare against. */
  regularMarketChange: number | null
  regularMarketChangePercent: number | null
  regularMarketPreviousClose: number | null
  regularMarketOpen?: number
  regularMarketDayHigh?: number
  regularMarketDayLow?: number
  regularMarketVolume?: number
  marketCap?: number
  fiftyTwoWeekHigh?: number
  fiftyTwoWeekLow?: number
  /** ISO currency code. null when Yahoo omits it and it cannot be inferred from the symbol. */
  currency?: string | null
  exchangeName?: string
  quoteType?: string
}

export interface HistoryData {
  timestamp: number
  open: number
  high: number
  low: number
  close: number
  volume: number
}

export interface PortfolioHolding {
  id: string
  symbol: string
  shares: number
  avgPrice: number
  notes?: string
  createdAt: string
}

export interface PortfolioData {
  holdings: PortfolioHolding[]
}

export interface AlertCondition {
  id: string
  symbol: string
  type: 'above' | 'below'
  targetPrice: number
  triggered: boolean
  createdAt: string
  lastChecked?: string
}

export interface ChileIndicator {
  codigo: string
  nombre: string
  unidad_medida: string
  fecha: string
  valor: number
}
