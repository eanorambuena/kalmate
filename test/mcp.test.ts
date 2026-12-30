import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { handleMcp, MCP_TOOLS, type McpDeps } from '../server/utils/mcp.ts'

const deps: McpDeps = {
  services: {
    quotes: async (s: string[]) => ({ symbol: s[0], currency: 'USD' }),
    history: async () => [],
    fundamentals: async (symbol: string, asOf: string) => ({ symbol, asOf }) as any,
    news: async () => [{ title: 't', publisher: 'p', link: 'l', providerPublishTime: 1, uuid: 'x' }],
    search: async () => [{ symbol: 'NVDA', shortname: 'NVIDIA', quoteType: 'EQUITY' }],
  },
  history: async () => Array.from({ length: 80 }, (_, i) => ({ timestamp: i, close: 100 + i })),
  today: () => '2026-01-02',
}
const rpc = (method: string, params?: object, id: number | undefined = 1) => handleMcp({ jsonrpc: '2.0', id, method, params }, deps) as Promise<any>
const call = async (name: string, args: object) => (await rpc('tools/call', { name, arguments: args })).result

describe('mcp', () => {
  it('negotiates the protocol and lists only read-only tools', async () => {
    assert.equal((await rpc('initialize', { protocolVersion: '2025-06-18' })).result.protocolVersion, '2025-06-18')
    assert.equal((await rpc('initialize', { protocolVersion: '1999' })).result.protocolVersion, '2025-11-25')
    assert.equal((await rpc('tools/list')).result.tools.length, MCP_TOOLS.length)
    assert.ok(MCP_TOOLS.every(t => t.annotations.readOnlyHint))
  })

  it('answers every tool', async () => {
    for (const [name, args] of [['search_symbol', { query: 'nvidia' }], ['get_quote', { symbols: 'nvda' }], ['get_trend', { symbol: 'NVDA' }], ['get_fundamentals', { symbol: 'NVDA' }], ['get_news', {}]] as const) {
      const result = await call(name, args)
      assert.ok(!result.isError, `${name}: ${result.content[0].text}`)
    }
    assert.match((await call('get_fundamentals', { symbol: 'NVDA' })).content[0].text, /2026-01-02/)
  })

  it('rejects bad input, unknown methods and batches', async () => {
    assert.equal((await call('get_quote', { symbols: 'a b;' })).isError, true)
    assert.equal((await rpc('tools/call', { name: 'delete_all' })).error.code, -32602)
    assert.equal((await rpc('resources/list')).error.code, -32601)
    assert.equal((await handleMcp([], deps) as any).error.code, -32600)
    assert.equal(await handleMcp({ jsonrpc: '2.0', method: 'notifications/initialized' }, deps), null)
  })
})
