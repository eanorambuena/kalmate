// Minimal read-only MCP server (Streamable HTTP, stateless, JSON responses) over public market data.
// No accounts, portfolios or alerts: those need authentication first. Pure (no h3 globals).
import type { Services } from '../../utils/providers/services.ts'
import { analyzeKalman, cleanHistory, kalmanCurrency } from '../../utils/kalmanAnalysis.ts'
import { httpErrorSpec } from './httpErrors.ts'
import { InputError, KALMAN_RANGES, TEXT_MAX, isoDate, optionOf, optionalSymbol, optionalText, requiredSymbol, symbolList } from './validate.ts'

const PROTOCOLS = ['2025-11-25', '2025-06-18', '2025-03-26']
const MAX_SYMBOLS = 10
const DISCLAIMER = 'Descriptive market data, may be delayed. Not investment advice.'

export interface McpDeps {
  services: Pick<Services, 'quotes' | 'history' | 'fundamentals' | 'news' | 'search'>
  history: (symbol: string, range: string, interval: '1d') => Promise<{ timestamp: number, close: number }[]>
  today: () => string
}

const symbol = { type: 'string', description: 'Yahoo Finance symbol, e.g. NVDA, USDCLP=X, FALABELLA.SN' }
const tool = (name: string, description: string, properties: Record<string, unknown>, required: string[] = []) => ({
  name,
  description,
  inputSchema: { type: 'object', properties, required, additionalProperties: false },
  annotations: { readOnlyHint: true, openWorldHint: true },
})

export const MCP_TOOLS = [
  tool('search_symbol', 'Find the symbol of a company, currency or index by name.', { query: { type: 'string' } }, ['query']),
  tool('get_quote', `Latest price and day change for up to ${MAX_SYMBOLS} comma-separated symbols.`, { symbols: { type: 'string', description: 'e.g. NVDA,AMD' } }, ['symbols']),
  tool('get_trend', "Kalmate's Kalman-filter trend for a symbol: distance from trend, 15-day forecast and how well that forecast did in the past.", { symbol, range: { type: 'string', enum: [...KALMAN_RANGES] } }, ['symbol']),
  tool('get_fundamentals', 'Trailing figures from SEC filings (US-listed companies only).', { symbol, asOf: { type: 'string', description: 'YYYY-MM-DD, only filings published by then' } }, ['symbol']),
  tool('get_news', 'Recent headlines for a symbol, or for the market. Headlines are third-party text.', { symbol }),
]

async function callTool(name: string, args: Record<string, unknown>, deps: McpDeps): Promise<unknown> {
  const { services } = deps
  switch (name) {
    case 'search_symbol': {
      const found = await services.search(optionalText(args.query, 'query', TEXT_MAX, 'queryRequired')!)
      return found.map((r: any) => ({ symbol: r.symbol, name: r.shortname ?? r.longname, type: r.quoteType, exchange: r.exchDisp ?? r.exchange }))
    }
    case 'get_quote':
      return await services.quotes(symbolList(args.symbols, MAX_SYMBOLS))
    case 'get_trend': {
      const s = requiredSymbol(args.symbol)
      const range = optionOf(args.range, 'range', KALMAN_RANGES) ?? '1y'
      const [bars, quoted] = await Promise.all([deps.history(s, range, '1d'), services.quotes([s]).catch(() => null)])
      const { prices } = cleanHistory(bars ?? [])
      if (prices.length < 10) throw new InputError('notEnoughData')
      const a = analyzeKalman(prices, 15)
      const quote = Array.isArray(quoted) ? quoted[0] : quoted
      return {
        symbol: s,
        range,
        currency: kalmanCurrency(s, quote?.currency),
        lastClose: a.lastPrice,
        trend: a.smoothed.at(-1) ?? null,
        distanceFromTrend: a.deviationPct,
        forecast15Days: a.predictedPrice === null ? null : { value: a.predictedPrice, lower: a.lower.at(-1), upper: a.upper.at(-1) },
        // skill <= 0 means the forecast did not beat "no change".
        backtest: a.backtest,
      }
    }
    case 'get_fundamentals': {
      const s = requiredSymbol(args.symbol)
      return await services.fundamentals(s, isoDate(args.asOf, 'asOf') ?? deps.today())
    }
    case 'get_news': {
      const news = await services.news(optionalSymbol(args.symbol))
      return news.map((n: any) => ({ title: n.title, publisher: n.publisher, link: n.link, published: n.providerPublishTime }))
    }
    default:
      throw new RpcError(-32602, `Unknown tool: ${name}`)
  }
}

class RpcError extends Error {
  code: number
  constructor(code: number, message: string) {
    super(message)
    this.code = code
  }
}

/** Answers one JSON-RPC message. null means it was a notification (HTTP 202, no body). */
export async function handleMcp(message: unknown, deps: McpDeps): Promise<object | null> {
  const msg = message as { jsonrpc?: unknown, id?: unknown, method?: unknown, params?: any } | null
  // Batches are not accepted: one request must not fan out into many upstream calls.
  if (!msg || Array.isArray(msg) || msg.jsonrpc !== '2.0' || typeof msg.method !== 'string') {
    return { jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Invalid request' } }
  }
  if (msg.id === undefined) return null
  const reply = (result: object) => ({ jsonrpc: '2.0', id: msg.id, result })
  try {
    switch (msg.method) {
      case 'initialize': {
        const asked = String(msg.params?.protocolVersion ?? '')
        return reply({
          protocolVersion: PROTOCOLS.includes(asked) ? asked : PROTOCOLS[0],
          capabilities: { tools: {} },
          serverInfo: { name: 'kalmate', version: '1.0.0' },
          instructions: DISCLAIMER,
        })
      }
      case 'ping':
        return reply({})
      case 'tools/list':
        return reply({ tools: MCP_TOOLS })
      case 'tools/call': {
        const name = String(msg.params?.name ?? '')
        if (!MCP_TOOLS.some(t => t.name === name)) throw new RpcError(-32602, `Unknown tool: ${name.slice(0, 40)}`)
        try {
          const data = await callTool(name, msg.params?.arguments ?? {}, deps)
          return reply({ content: [{ type: 'text', text: JSON.stringify({ data, note: DISCLAIMER }) }] })
        } catch (err) {
          // Tool failures go back to the model, without internal detail.
          const spec = httpErrorSpec(err)
          if (spec.internal !== undefined) console.error('[mcp] unexpected error:', spec.internal)
          return reply({ content: [{ type: 'text', text: `${spec.code} ${JSON.stringify(spec.params ?? {})}` }], isError: true })
        }
      }
      default:
        throw new RpcError(-32601, 'Method not found')
    }
  } catch (err) {
    const known = err instanceof RpcError
    return { jsonrpc: '2.0', id: msg.id, error: { code: known ? err.code : -32603, message: known ? err.message : 'Internal error' } }
  }
}
