import type { Page, Route } from '@playwright/test'
import {
  CHILE, NEWS, SEARCH_CATALOG, historyFor, kalmanFor, quoteFor, screenerRows,
} from './data'

export interface ApiCall { method: string; path: string; query: Record<string, string>; body: any }

/** localStorage keys that hold a visitor's portfolio and alerts (utils/privateData.ts). */
export const PORTFOLIO_KEY = 'kalmate.portfolio.v1'
export const ALERTS_KEY = 'kalmate.alerts.v1'

export interface MockApi {
  calls: ApiCall[]
  /** Reply of /api/generate-pipeline. Return null to answer 500 (the app then falls back to its local generator). */
  generatePlan: (() => unknown) | null
  /** Symbols whose /api/quote answers 404. */
  failQuotes: Set<string>
  callsTo(path: string): ApiCall[]
}

const JSON_HEADERS = { 'content-type': 'application/json' }

/** Quarterly EPS and book value per share, oldest first, for the Valuation template (fair value node). */
function fundamentalsHistoryFor(symbol: string) {
  const today = new Date()
  const points = []
  for (let i = 23; i >= 0; i--) {
    const d = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - i * 3, 0))
    points.push({
      asOf: d.toISOString().slice(0, 10),
      eps: 1.5 + (23 - i) * 0.05,
      bookValuePerShare: 4 + (23 - i) * 0.1,
      freeCashFlowPerShare: 1.2 + (23 - i) * 0.04,
    })
  }
  const last = points[points.length - 1]!
  return {
    symbol,
    current: { eps: last.eps, bookValuePerShare: last.bookValuePerShare, freeCashFlowPerShare: last.freeCashFlowPerShare, netIncome: null, freeCashFlow: null, shares: null, coverage: 1 },
    points,
  }
}

function json(route: Route, body: unknown, status = 200) {
  return route.fulfill({ status, headers: JSON_HEADERS, body: JSON.stringify(body) })
}

export const DEFAULT_PLAN = {
  nodes: [
    { type: 'symbolInput', data: { symbol: 'MSFT' } },
    { type: 'priceFeed', data: {} },
    { type: 'chartOutput', data: {} },
  ],
  edges: [
    { source: 0, target: 1, sourceHandle: 'symbol', targetHandle: 'symbol' },
    { source: 1, target: 2, sourceHandle: 'priceSeries', targetHandle: 'mainSeries' },
  ],
}

/**
 * Serves every /api/* request from memory and blocks all third-party hosts, so the suite is
 * deterministic and runs offline. Returns the mutable state so tests can seed and inspect it.
 */
export async function mockApi(page: Page): Promise<MockApi> {
  const api: MockApi = {
    calls: [],
    generatePlan: () => DEFAULT_PLAN,
    failQuotes: new Set(),
    callsTo(path) { return api.calls.filter(c => c.path === path) },
  }
  // Registered first, so the API route below wins for same-origin requests.
  await page.route(url => !['localhost', '127.0.0.1'].includes(url.hostname), route => route.abort())

  await page.route(url => url.pathname.startsWith('/api/'), async (route) => {
    const req = route.request()
    const url = new URL(req.url())
    const path = url.pathname
    const method = req.method()
    const query = Object.fromEntries(url.searchParams.entries())
    let body: any = null
    try { body = req.postDataJSON() } catch { /* no body */ }
    api.calls.push({ method, path, query, body })

    if (path === '/api/quote') {
      const symbols = (query.symbols ?? query.symbol ?? '').split(',').filter(Boolean)
      if (symbols.some(s => api.failQuotes.has(s))) return json(route, { statusMessage: 'Not found' }, 404)
      return json(route, query.symbols ? symbols.map(quoteFor) : quoteFor(symbols[0]!))
    }
    if (path === '/api/history') return json(route, historyFor(query.symbol ?? 'AAPL', query.range ?? '1mo', query.interval))
    if (path === '/api/kalman') return json(route, kalmanFor(query.symbol ?? 'AAPL'))
    if (path === '/api/fundamentals/history') return json(route, fundamentalsHistoryFor(query.symbol ?? 'AAPL'))
    if (path === '/api/search') {
      const q = (query.q ?? '').toLowerCase()
      return json(route, SEARCH_CATALOG.filter(r => r.symbol.toLowerCase().startsWith(q) || r.shortname.toLowerCase().includes(q)))
    }
    if (path === '/api/screener') return json(route, screenerRows())
    if (path === '/api/news') return json(route, NEWS)
    if (path === '/api/indicadores-chile') return json(route, CHILE)

    // Portfolio and alerts never reach the server: any /api/portfolio or /api/alerts call is unmocked (404).

    if (path === '/api/generate-pipeline') {
      const plan = api.generatePlan?.()
      return plan == null ? json(route, { error: 'unavailable' }, 500) : json(route, plan)
    }

    return json(route, { statusMessage: `Unmocked ${path}` }, 404)
  })

  return api
}

/**
 * Seeds this browser's portfolio and alerts before the app loads. Runs once per tab, so a reload keeps
 * whatever the test (or the user) changed since.
 */
export async function seedPrivateData(page: Page, seed: { portfolio?: unknown[], alerts?: unknown[] }) {
  await page.addInitScript((s: { portfolio?: unknown[], alerts?: unknown[] }) => {
    try {
      if (sessionStorage.getItem('e2e-seeded')) return
      sessionStorage.setItem('e2e-seeded', '1')
      if (s.portfolio) localStorage.setItem('kalmate.portfolio.v1', JSON.stringify(s.portfolio))
      if (s.alerts) localStorage.setItem('kalmate.alerts.v1', JSON.stringify(s.alerts))
    } catch { /* storage unavailable */ }
  }, seed)
}

/** Reads a stored list back from the page's localStorage (null when the key was never written). */
export async function storedList(page: Page, key: string): Promise<any[] | null> {
  return page.evaluate((k) => {
    const raw = localStorage.getItem(k)
    return raw == null ? null : JSON.parse(raw)
  }, key)
}
