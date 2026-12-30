export const DEFAULT_WATCHLIST = [
  'SPY', 'QQQ', 'AAPL', 'MSFT', 'GOOGL', 'AMZN', 'NVDA', 'META', 'TSLA',
]

export const MAJOR_INDICES = [
  { symbol: '^GSPC', name: 'S&P 500' },
  { symbol: '^IXIC', name: 'Nasdaq' },
  { symbol: '^DJI', name: 'Dow Jones' },
  { symbol: '^N225', name: 'Nikkei 225' },
]

export const FOREX_PAIRS = [
  { symbol: 'USDEUR=X', name: 'USD/EUR' },
  { symbol: 'USDCLP=X', name: 'USD/CLP' },
  { symbol: 'USDBRL=X', name: 'USD/BRL' },
]

export const BONDS = [
  { symbol: '^TNX', name: 'US 10-year' },
  { symbol: '^TYX', name: 'US 30-year' },
  { symbol: '^FVX', name: 'US 5-year' },
  { symbol: '^IRX', name: 'US 3-month' },
]

export const COMMODITIES = [
  { symbol: 'GC=F', name: 'Gold' },
  { symbol: 'SI=F', name: 'Silver' },
  { symbol: 'CL=F', name: 'Crude oil' },
  { symbol: 'NG=F', name: 'Natural gas' },
  { symbol: 'HG=F', name: 'Copper' },
]

export const CRYPTO = [
  { symbol: 'BTC-USD', name: 'Bitcoin' },
  { symbol: 'ETH-USD', name: 'Ethereum' },
  { symbol: 'SOL-USD', name: 'Solana' },
  { symbol: 'USDT-USD', name: 'USDT/USD' },
]

export const ALL_MARKETS = {
  'EQUITIES': DEFAULT_WATCHLIST.map(s => ({ symbol: s, name: s })),
  'INDICES': MAJOR_INDICES,
  'FOREX': FOREX_PAIRS,
  'BONDS': BONDS,
  'COMMODITIES': COMMODITIES,
  'CRYPTO': CRYPTO,
}

/** The one public contact address shown on the contact, legal and footer pages. */
export const CONTACT_EMAIL = 'a25.eanorambuena@gmail.com'
