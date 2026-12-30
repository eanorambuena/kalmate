import type { Page, Route } from '@playwright/test'
import {
  CHILE, NEWS, SEARCH_CATALOG, historyFor, kalmanFor, quoteFor, screenerRows,
  type AlertRow, type Holding,
} from './data'
import { createServices, type Upstream } from '../../utils/providers/services.ts'
import { entitlementsFor, runPipelineRequest } from '../../server/utils/pipelineRun.ts'

export interface ApiCall { method: string; path: string; query: Record<string, string>; body: any }

export interface MockApi {
  portfolio: Holding[]
  alerts: AlertRow[]
  /** The signed-in account, or null when signed out. Starts signed in so the portfolio and alert specs run. */
  user: { username: string; plan: 'free' | 'pro' } | null
  /** Usernames already taken, for the register flow. */
  takenUsernames: Set<string>
  calls: ApiCall[]
  /** Reply of /api/generate-pipeline. Return null to answer 500 (the app then falls back to its local generator). */
  generatePlan: (() => unknown) | null
  /** When set, /api/generate-pipeline answers 429 with this Retry-After (seconds). */
  generateRetryAfter: number | null
  /** When set, /api/generate-pipeline answers 429 aiQuotaReached with this daily limit (the server's daily AI quota). */
  generateQuotaLimit: number | null
  /** Symbols whose /api/quote answers 404. */
  failQuotes: Set<string>
  /** When true, /api/fundamentals answers 404 (the stock page then hides the panel). */
  failFundamentals: boolean
  /** When true, /api/indicadores-chile answers 503. */
  failChile: boolean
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

/** Latest SEC-derived snapshot, shaped like /api/fundamentals (FundamentalsSnapshot + symbol). */
function fundamentalsSnapshotFor(symbol: string) {
  return {
    symbol,
    asOf: '2026-12-04',
    eps: 6.42,
    netIncome: 97_000_000_000,
    equity: 56_950_000_000,
    shares: 15_300_000_000,
    bookValuePerShare: 3.72,
    operatingCashFlow: 118_000_000_000,
    capex: -11_000_000_000,
    freeCashFlow: 107_000_000_000,
    freeCashFlowPerShare: 7.0,
    coverage: 0.8,
  }
}

function json(route: Route, body: unknown, status = 200) {
  return route.fulfill({ status, headers: JSON_HEADERS, body: JSON.stringify(body) })
}

/** Same shape as the server's apiError: a message plus a stable `data.code` the UI translates. */
function apiFailure(route: Route, status: number, code: string, statusMessage: string) {
  return json(route, { statusCode: status, statusMessage, data: { code } }, status)
}

function mockPlan(api: MockApi): 'free' | 'pro' {
  return api.user?.plan === 'pro' ? 'pro' : 'free'
}

/** The single password the mock accepts; any other password is "wrong". */
export const MOCK_PASSWORD = 'correct-horse'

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
    portfolio: [],
    alerts: [],
    user: { username: 'e2e-user', plan: 'free' },
    takenUsernames: new Set(['taken-user']),
    calls: [],
    generatePlan: () => DEFAULT_PLAN,
    generateRetryAfter: null,
    generateQuotaLimit: null,
    failQuotes: new Set(),
    failFundamentals: false,
    failChile: false,
    callsTo(path) { return api.calls.filter(c => c.path === path) },
  }
  let nextId = 1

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
    if (path === '/api/closes') {
      const symbols = (query.symbols ?? '').split(',').filter(Boolean)
      return json(route, Object.fromEntries(symbols.map(sym => [sym, historyFor(sym, '3mo').map(c => c.close)])))
    }
    if (path === '/api/history') return json(route, historyFor(query.symbol ?? 'AAPL', query.range ?? '1mo', query.interval))
    // Pipelines run on the server. The mock runs the same server logic, with the fixture candles as market data.
    // The plan is the signed-in account's stored plan; signed out is Free.
    if (path === '/api/pipeline/entitlements') return json(route, entitlementsFor(mockPlan(api)))
    if (path === '/api/pipeline/run') {
      const history: Upstream['history'] = async (symbol, range, interval) => historyFor(symbol, range ?? '1mo', interval)
      const market = createServices({ upstream: { history } })
      const out = await runPipelineRequest(body, {
        plan: mockPlan(api),
        rateKey: 'e2e',
        data: () => market,
        limiter: { hit: () => ({ allowed: true, retryAfterSeconds: 0 }) },
      })
      if (out.status === 200) return json(route, out.body)
      return json(route, { statusCode: out.status, statusMessage: out.message, data: out.data }, out.status)
    }
    if (path === '/api/kalman') return json(route, kalmanFor(query.symbol ?? 'AAPL'))
    if (path === '/api/fundamentals/history') return json(route, fundamentalsHistoryFor(query.symbol ?? 'AAPL'))
    if (path === '/api/search') {
      const q = (query.q ?? '').toLowerCase()
      return json(route, SEARCH_CATALOG.filter(r => r.symbol.toLowerCase().startsWith(q) || r.shortname.toLowerCase().includes(q)))
    }
    if (path === '/api/screener') return json(route, screenerRows())
    if (path === '/api/fundamentals') {
      if (api.failFundamentals) return json(route, { statusMessage: 'No filings' }, 404)
      return json(route, fundamentalsSnapshotFor(query.symbol ?? 'AAPL'))
    }
    if (path === '/api/news') return json(route, NEWS)
    if (path === '/api/indicadores-chile') {
      if (api.failChile) {
        return json(route, { statusMessage: 'Upstream unavailable' }, 503)
      }
      return json(route, CHILE)
    }

    if (path === '/api/metrics/event') return route.fulfill({ status: 204 })

    if (path === '/api/auth/me') return json(route, { user: api.user })
    if (path === '/api/auth/logout') {
      api.user = null
      return json(route, { success: true })
    }
    if (path === '/api/auth/login') {
      if (body?.password !== MOCK_PASSWORD || body?.username !== 'e2e-user') {
        return apiFailure(route, 401, 'invalidCredentials', 'Wrong username or password')
      }
      api.user = { username: 'e2e-user', plan: 'free' }
      return json(route, { id: 'u-e2e', username: 'e2e-user' })
    }
    if (path === '/api/auth/register') {
      const name = String(body?.username ?? '').toLowerCase()
      if (api.takenUsernames.has(name)) return apiFailure(route, 409, 'usernameTaken', 'That username is taken')
      api.takenUsernames.add(name)
      api.user = { username: name, plan: 'free' }
      return json(route, { id: `u-${name}`, username: name })
    }

    // Per-account data needs a session, like the server (401 with the same code).
    if ((path.startsWith('/api/portfolio') || path.startsWith('/api/alerts')) && !api.user) {
      return apiFailure(route, 401, 'authRequired', 'Sign in to continue')
    }

    if (path === '/api/portfolio') {
      if (method === 'POST') {
        const h: Holding = { id: `h${nextId++}`, symbol: body.symbol, shares: body.shares, avgPrice: body.avgPrice, createdAt: '2026-12-04T00:00:00Z' }
        api.portfolio.push(h)
        return json(route, h)
      }
      return json(route, { holdings: api.portfolio })
    }
    if (path.startsWith('/api/portfolio/') && method === 'DELETE') {
      api.portfolio = api.portfolio.filter(h => h.id !== path.split('/').pop())
      return json(route, { ok: true })
    }

    if (path === '/api/alerts/check') return json(route, { checked: api.alerts.length, triggered: 0, results: [] })
    if (path === '/api/alerts') {
      if (method === 'POST') {
        const a: AlertRow = { id: `a${nextId++}`, symbol: body.symbol, type: body.type, targetPrice: body.targetPrice, triggered: false, createdAt: '2026-12-04T00:00:00Z' }
        api.alerts.push(a)
        return json(route, a)
      }
      return json(route, api.alerts)
    }
    if (path.startsWith('/api/alerts/')) {
      const id = path.split('/').pop()
      if (method === 'DELETE') api.alerts = api.alerts.filter(a => a.id !== id)
      if (method === 'PATCH') api.alerts = api.alerts.map(a => (a.id === id ? { ...a, ...body } : a))
      return json(route, { ok: true })
    }

    if (path === '/api/generate-pipeline') {
      if (api.generateQuotaLimit != null) {
        const limit = api.generateQuotaLimit
        return route.fulfill({
          status: 429,
          contentType: 'application/json',
          headers: { 'Retry-After': '3600' },
          body: JSON.stringify({ statusCode: 429, data: { code: 'aiQuotaReached', params: { limit, plan: 'free' } } }),
        })
      }
      if (api.generateRetryAfter != null) {
        const seconds = api.generateRetryAfter
        return route.fulfill({
          status: 429,
          contentType: 'application/json',
          headers: { 'Retry-After': String(seconds) },
          body: JSON.stringify({ statusCode: 429, data: { code: 'aiRateLimitedWait', params: { seconds } } }),
        })
      }
      const plan = api.generatePlan?.()
      return plan == null ? json(route, { error: 'unavailable' }, 500) : json(route, plan)
    }

    return json(route, { statusMessage: `Unmocked ${path}` }, 404)
  })

  return api
}
