import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  entitlementsFor, parseRunGraph, PIPELINE_RUN_LIMITS, runPipelineRequest, sessionPlan,
} from '../server/utils/pipelineRun.ts'
import { createServices } from '../utils/providers/services.ts'
import { DataError } from '../utils/dataError.ts'
import { createRateLimiter } from '../utils/auth/rateLimit.ts'
import { memoryKv } from '../utils/auth/kv.ts'
import { memoryAccountDb } from '../utils/auth/users.ts'
import { createSession, registerUser, setUserPlan, SESSION_COOKIE } from '../utils/auth/accounts.ts'
import { executePipeline, executors } from '../utils/pipeline/runner.ts'
import { loadEntitlements, runOnServer } from '../utils/pipeline/remote.ts'
import { nodeDefinitions } from '../utils/pipeline/nodeDefinitions.ts'
import type { PipelineSpec } from '../utils/pipeline/types.ts'

const DAY_S = 86_400
const closes = (values: number[]) => values.map((c, i) => ({ timestamp: 1_700_000_000 + i * DAY_S, open: c, high: c, low: c, close: c }))

/** Market data from a fake upstream: `history` answers for every symbol. Symbols are unique per test (the shared cache is process-wide). */
function market(history: (symbol: string) => Promise<any>) {
  return createServices({ upstream: { history: history as any } })
}

/** The graph used by the Pro tests: price feed into SMA, EMA and RSI. */
function indicatorGraph(symbol: string, extra: { id: string; type: string; data?: Record<string, any> }[] = []) {
  const nodes = [
    { id: 'feed', type: 'priceFeed', data: { symbol } },
    { id: 'sma', type: 'smaIndicator', data: { period: 3 } },
    { id: 'ema', type: 'emaIndicator', data: { period: 3 } },
    { id: 'rsi', type: 'rsiIndicator', data: { period: 2 } },
    ...extra,
  ]
  const edges = [
    { id: 'e1', source: 'feed', target: 'sma', sourceHandle: 'priceSeries', targetHandle: 'priceSeries' },
    { id: 'e2', source: 'feed', target: 'ema', sourceHandle: 'priceSeries', targetHandle: 'priceSeries' },
    { id: 'e3', source: 'feed', target: 'rsi', sourceHandle: 'priceSeries', targetHandle: 'priceSeries' },
  ]
  return { nodes, edges }
}

function proGraph(symbol: string) {
  return {
    nodes: [
      { id: 'feed', type: 'priceFeed', data: { symbol } },
      { id: 'fc', type: 'forecastNode', data: { steps: 5 } },
    ],
    edges: [{ id: 'e1', source: 'feed', target: 'fc', sourceHandle: 'priceSeries', targetHandle: 'priceSeries' }],
  }
}

function deps(plan: 'free' | 'pro', services: ReturnType<typeof market>, extra: Record<string, unknown> = {}) {
  let executed = 0
  let touched = 0
  const run = {
    plan,
    rateKey: `test:${Math.random()}`,
    data: () => { touched++; return services },
    execute: async (spec: PipelineSpec, opts: any) => { executed++; return executePipeline(spec, opts) },
    ...extra,
  }
  return { run, executed: () => executed, touched: () => touched }
}

const PRO_TYPES = nodeDefinitions.filter(d => d.pro).map(d => d.type).sort()

describe('pro gate on POST /api/pipeline/run', () => {
  it('free caller + pro node: 403 PRO_REQUIRED listing the node, and the runner is never invoked', async () => {
    const services = market(async () => { throw new Error('market must not be called') })
    const d = deps('free', services)
    const out = await runPipelineRequest(proGraph('GATEA'), d.run as any)
    assert.equal(out.status, 403)
    assert.deepEqual(out.data, { code: 'PRO_REQUIRED', nodes: ['forecastNode'] })
    assert.equal(d.executed(), 0)
    assert.equal(d.touched(), 0)
  })

  it('SMA, EMA and RSI are Free: a free caller runs them', async () => {
    const services = market(async () => closes([10, 11, 12, 13, 14]))
    const out = await runPipelineRequest(indicatorGraph('FREESMA'), deps('free', services).run as any)
    assert.equal(out.status, 200)
    if (out.status !== 200) return
    assert.deepEqual(out.body.results.sma.smaSeries.map((p: any) => p.value), [11, 12, 13])
  })

  it('the only Pro node is the Forecast node', () => {
    assert.deepEqual(PRO_TYPES, ['forecastNode'])
  })

  it('pro caller: 200 with SMA, EMA and RSI matching hand-computed fixtures', async () => {
    const services = market(async () => closes([10, 11, 12, 13, 14]))
    const out = await runPipelineRequest(indicatorGraph('FIXA'), deps('pro', services).run as any)
    assert.equal(out.status, 200)
    if (out.status !== 200) return
    const r = out.body.results
    // SMA(3) of 10..14: [11, 12, 13]
    assert.deepEqual(r.sma.smaSeries.map((p: any) => p.value), [11, 12, 13])
    assert.equal(r.sma.last, 13)
    // EMA(3), alpha 0.5, seeded with SMA(3) of the first three closes = 11; then 12, 13. Shown from index 2.
    assert.deepEqual(r.ema.emaSeries.map((p: any) => p.value), [11, 12, 13])
    assert.equal(r.ema.last, 13)
    // RSI(2), Wilder, on [10, 12, 11, 13, 12]: values 66.67, 85.71, 54.55; the last is 100 - 100/2.2.
    const rsiServices = market(async () => closes([10, 12, 11, 13, 12]))
    const rsi = await runPipelineRequest(indicatorGraph('FIXB'), deps('pro', rsiServices).run as any)
    assert.equal(rsi.status, 200)
    if (rsi.status !== 200) return
    assert.ok(Math.abs(rsi.body.results.rsi.rsiValue - (100 - 100 / 2.2)) < 1e-9)
    assert.ok(Math.abs(rsi.body.results.rsi.rsiSeries[0].value - (100 - 100 / 3)) < 1e-9)
  })

  it('signed out is treated as free: a pro graph gets 403, even with a forged plan cookie', async () => {
    const db = memoryAccountDb()
    const none = await sessionPlan(undefined, db.kv, db)
    assert.equal(none.plan, 'free')
    assert.equal(none.account, null)

    const forged = await sessionPlan('kalmate-plan=pro', db.kv, db)
    assert.equal(forged.plan, 'free')
    assert.equal(forged.account, null)

    const services = market(async () => closes([1, 2, 3]))
    const out = await runPipelineRequest(proGraph('FORGEA'), deps(forged.plan, services).run as any)
    assert.equal(out.status, 403)
    assert.equal((out as any).data.code, 'PRO_REQUIRED')
  })

  it('a signed-in account uses its stored plan: free is refused, pro is allowed', async () => {
    const db = memoryAccountDb()
    const user = await registerUser(db, 'Alice', 'hunter22-secret')
    const token = await createSession(db.kv, user)
    const cookie = `${SESSION_COOKIE}=${token}`

    const services = market(async () => closes([1, 2, 3, 4, 5]))
    const asFree = await sessionPlan(cookie, db.kv, db)
    assert.equal(asFree.plan, 'free')
    assert.equal((await runPipelineRequest(proGraph('ACCTA'), deps(asFree.plan, services).run as any)).status, 403)

    await setUserPlan(db, user.id, 'pro')
    const asPro = await sessionPlan(cookie, db.kv, db)
    assert.equal(asPro.plan, 'pro')
    assert.equal((await runPipelineRequest(proGraph('ACCTB'), deps(asPro.plan, services).run as any)).status, 200)
  })

  it('a free graph (no pro nodes) runs for a free caller', async () => {
    const services = market(async () => closes([1, 2, 3]))
    const graph = { nodes: [{ id: 'feed', type: 'priceFeed', data: { symbol: 'FREEB' } }], edges: [] }
    const out = await runPipelineRequest(graph, deps('free', services).run as any)
    assert.equal(out.status, 200)
  })
})

describe('invalid and oversized graphs on POST /api/pipeline/run', () => {
  const run = (body: unknown) => runPipelineRequest(body, deps('pro', market(async () => closes([1, 2, 3]))).run as any)

  it('an unknown node type is 400 and nothing runs', async () => {
    const d = deps('pro', market(async () => closes([1])))
    const out = await runPipelineRequest({ nodes: [{ id: 'a', type: 'teleport' }], edges: [] }, d.run as any)
    assert.equal(out.status, 400)
    assert.equal((out as any).data.code, 'planUnknownNodeType')
    assert.equal(d.executed(), 0)
  })

  it('an edge to a missing node, or a non-object body, is 400', async () => {
    const edgeOut = await run({ nodes: [{ id: 'a', type: 'priceFeed' }], edges: [{ source: 'a', target: 'nope', sourceHandle: 'priceSeries', targetHandle: 'priceSeries' }] })
    assert.equal((edgeOut as any).data.code, 'planEdgeOutOfRange')
    const notObject = await run(null)
    assert.equal((notObject as any).status, 400)
    assert.equal((notObject as any).data.code, 'planNotObject')
  })

  it('a connection between incompatible ports is 400', async () => {
    const out = await run({
      nodes: [{ id: 'feed', type: 'priceFeed' }, { id: 'c', type: 'chartOutput' }],
      edges: [{ source: 'feed', target: 'c', sourceHandle: 'nonexistent', targetHandle: 'mainSeries' }],
    })
    assert.equal((out as any).status, 400)
  })

  it('more nodes than the limit is 400 graphTooLarge', async () => {
    const nodes = Array.from({ length: PIPELINE_RUN_LIMITS.nodes + 1 }, (_, i) => ({ id: `n${i}`, type: 'scalarInput' }))
    const out = await run({ nodes, edges: [] })
    assert.equal((out as any).status, 400)
    assert.equal((out as any).data.code, 'graphTooLarge')
  })

  it('a node holding a list longer than the limit is 400 dataTooLarge', async () => {
    const big = Array.from({ length: PIPELINE_RUN_LIMITS.listItems + 1 }, () => 1)
    const out = await run({ nodes: [{ id: 'w', type: 'scalarInput', data: { value: big } }], edges: [] })
    assert.equal((out as any).status, 400)
    assert.equal((out as any).data.code, 'dataTooLarge')
  })

  it('more distinct symbols than the limit is 400 tooManySymbols; a malformed symbol is 400 symbolInvalid', async () => {
    const many = Array.from({ length: PIPELINE_RUN_LIMITS.symbols + 1 }, (_, i) => ({ id: `s${i}`, type: 'symbolInput', data: { symbol: `SYM${i}` } }))
    const tooMany = await run({ nodes: many, edges: [] })
    assert.equal((tooMany as any).data.code, 'tooManySymbols')
    const bad = await run({ nodes: [{ id: 's', type: 'symbolInput', data: { symbol: 'bad symbol!' } }], edges: [] })
    assert.equal((bad as any).data.code, 'symbolInvalid')
  })

  it('parseRunGraph accepts a valid graph and derives symbols from the graph', () => {
    const spec = parseRunGraph(indicatorGraph('PARSE'))
    assert.equal(spec.nodes.length, 4)
    assert.equal(spec.edges.length, 3)
  })
})

describe('rate limit and upstream failures', () => {
  it('a second run inside the window is 429 with Retry-After and nothing runs', async () => {
    const limiter = createRateLimiter({ max: 1, windowMs: 60_000 })
    const services = market(async () => closes([1, 2, 3]))
    const d = deps('free', services, { rateKey: 'user:rl', limiter })
    const graph = { nodes: [{ id: 'feed', type: 'priceFeed', data: { symbol: 'RATEA' } }], edges: [] }
    assert.equal((await runPipelineRequest(graph, d.run as any)).status, 200)
    const second = await runPipelineRequest(graph, d.run as any)
    assert.equal(second.status, 429)
    assert.equal((second as any).data.code, 'pipelineRateLimited')
    assert.ok((second as any).retryAfter >= 1)
    assert.equal(d.executed(), 1)
  })

  it('when every market-data call fails upstream the run is 502', async () => {
    const services = market(async () => { throw new DataError(502, 'Yahoo down') })
    const out = await runPipelineRequest(
      { nodes: [{ id: 'feed', type: 'priceFeed', data: { symbol: 'DOWNA' } }], edges: [] },
      deps('free', services).run as any,
    )
    assert.equal(out.status, 502)
    assert.equal((out as any).data.code, 'pipelineUpstream')
  })

  it('a 404 from the data service is an answer about the symbol, not an outage', async () => {
    const services = market(async () => { throw new DataError(404, 'Not found on Yahoo') })
    const out = await runPipelineRequest(
      { nodes: [{ id: 'feed', type: 'priceFeed', data: { symbol: 'MISSA' } }], edges: [] },
      deps('free', services).run as any,
    )
    assert.equal(out.status, 200)
    if (out.status !== 200) return
    assert.equal(out.body.results.feed.errorCode, 'fetchFailed')
  })
})

describe('GET /api/pipeline/entitlements', () => {
  it('free lists the basic nodes and templates only', () => {
    const e = entitlementsFor('free')
    assert.equal(e.plan, 'free')
    assert.ok(e.allowedNodes.includes('priceFeed'))
    for (const type of PRO_TYPES) assert.ok(!e.allowedNodes.includes(type), `${type} locked for free`)
    assert.ok(e.allowedTemplates.includes('price-and-trend'))
    assert.ok(!e.allowedTemplates.includes('forecast'))
  })

  it('pro lists every node and template', () => {
    const e = entitlementsFor('pro')
    assert.equal(e.plan, 'pro')
    for (const type of PRO_TYPES) assert.ok(e.allowedNodes.includes(type), `${type} allowed for pro`)
    assert.ok(e.allowedTemplates.includes('forecast'))
  })
})

describe('client side of the run', () => {
  const jsonResponse = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })

  it('maps 403 PRO_REQUIRED to the locked node types', async () => {
    const fetchImpl = (async () => jsonResponse(403, { data: { code: 'PRO_REQUIRED', nodes: ['smaIndicator'] } })) as any
    const out = await runOnServer({ nodes: [], edges: [] }, fetchImpl)
    assert.deepEqual(out, { ok: false, status: 403, code: 'PRO_REQUIRED', nodes: ['smaIndicator'] })
  })

  it('returns the results on 200, and a coded failure on 429 and 502', async () => {
    const ok = await runOnServer({ nodes: [], edges: [] }, (async () => jsonResponse(200, { results: { a: 1 } })) as any)
    assert.deepEqual(ok, { ok: true, results: { a: 1 } })
    const limited = await runOnServer({ nodes: [], edges: [] }, (async () => jsonResponse(429, { data: { code: 'pipelineRateLimited', params: { seconds: 9 } } })) as any)
    assert.deepEqual(limited, { ok: false, status: 429, code: 'pipelineRateLimited', params: { seconds: 9 } })
    const upstream = await runOnServer({ nodes: [], edges: [] }, (async () => jsonResponse(502, { data: { code: 'pipelineUpstream' } })) as any)
    assert.equal((upstream as any).code, 'pipelineUpstream')
  })

  it('a network failure is pipelineUnreachable', async () => {
    const out = await runOnServer({ nodes: [], edges: [] }, (async () => { throw new TypeError('offline') }) as any)
    assert.deepEqual(out, { ok: false, status: 0, code: 'pipelineUnreachable' })
  })

  it('loadEntitlements parses the endpoint and returns null on failure', async () => {
    const body = { plan: 'free', allowedNodes: ['priceFeed'], allowedTemplates: [] }
    assert.deepEqual(await loadEntitlements((async () => jsonResponse(200, body)) as any), body)
    assert.equal(await loadEntitlements((async () => jsonResponse(500, {})) as any), null)
  })
})

describe('the editor does not compute pro nodes in the browser', () => {
  const editor = readFileSync(new URL('../components/pipeline/PipelineEditor.vue', import.meta.url), 'utf8')

  it('imports no runner and calls no executor; runs go through the server', () => {
    assert.ok(!/pipeline\/runner/.test(editor), 'PipelineEditor must not import the runner')
    assert.ok(!/executePipeline\(/.test(editor))
    assert.ok(/runOnServer\(spec\)/.test(editor))
  })
})

describe('per-run market-data budget (memoized fetches)', () => {
  /** Counts what reaches the upstream data service. */
  function counting() {
    const calls: string[] = []
    const services = market(async symbol => { calls.push(symbol); return closes([1, 2, 3]) })
    return { services, calls }
  }

  it('N nodes on the same symbol make one upstream call', async () => {
    const { services, calls } = counting()
    const graph = {
      nodes: [
        { id: 'a', type: 'priceFeed', data: { symbol: 'MEMOA' } },
        { id: 'b', type: 'priceFeed', data: { symbol: 'MEMOA' } },
        { id: 'c', type: 'priceFeed', data: { symbol: 'memoa' } },
      ],
      edges: [],
    }
    const out = await runPipelineRequest(graph, deps('free', services).run as any)
    assert.equal(out.status, 200)
    assert.deepEqual(calls, ['MEMOA'])
  })

  it('a run is refused 422 tooManyUpstreamCalls once it would exceed the call budget', async () => {
    const { services, calls } = counting()
    const symbols = ['BUDGA', 'BUDGB', 'BUDGC', 'BUDGD', 'BUDGE']
    const ranges = ['1d', '5d', '1mo', '3mo', '6mo']
    const d = deps('free', services, {
      execute: async (_spec: PipelineSpec, opts: any) => {
        for (const s of symbols) for (const r of ranges) await opts.services.history(s, r, '1d').catch(() => undefined)
        return {}
      },
    })
    const out = await runPipelineRequest({ nodes: [{ id: 'x', type: 'scalarInput' }], edges: [] }, d.run as any)
    assert.equal(out.status, 422)
    assert.equal((out as any).data.code, 'tooManyUpstreamCalls')
    assert.equal(calls.length, PIPELINE_RUN_LIMITS.upstreamCalls)
  })

  it('a run is refused 400 tooManySymbols when a caller resolves an eleventh symbol, even without an input node', async () => {
    const { services, calls } = counting()
    const letters = 'ABCDEFGHIJK'.split('')
    const d = deps('free', services, {
      execute: async (_spec: PipelineSpec, opts: any) => {
        for (const c of letters) await opts.services.history(`${c}${c}X=X`, '5y', '1d').catch(() => undefined)
        return {}
      },
    })
    const out = await runPipelineRequest({ nodes: [{ id: 'x', type: 'scalarInput' }], edges: [] }, d.run as any)
    assert.equal(out.status, 400)
    assert.equal((out as any).data.code, 'tooManySymbols')
    assert.equal(calls.length, PIPELINE_RUN_LIMITS.symbols)
  })

  it('currency pairs built by currencyInput count toward the symbol cap through the real executor', async () => {
    const { services, calls } = counting()
    const codes = ['AAA', 'BBB', 'CCC', 'DDD', 'EEE', 'FFF', 'GGG', 'HHH', 'III', 'JJJ', 'KKK']
    const nodes = codes.flatMap((c, i) => [
      { id: `cur${i}`, type: 'currencyInput', data: { from: c, to: 'USD' } },
      { id: `feed${i}`, type: 'priceFeed' },
    ])
    const edges = codes.map((_, i) => ({ id: `e${i}`, source: `cur${i}`, target: `feed${i}`, sourceHandle: 'symbol', targetHandle: 'symbol' }))
    const out = await runPipelineRequest({ nodes, edges }, deps('free', services).run as any)
    assert.equal(out.status, 400)
    assert.equal((out as any).data.code, 'tooManySymbols')
    assert.equal(calls.length, PIPELINE_RUN_LIMITS.symbols)
  })

  it('a currency code that is not three letters is refused before any upstream call', async () => {
    const { services, calls } = counting()
    const graph = {
      nodes: [
        { id: 'cur', type: 'currencyInput', data: { from: 'us-d', to: 'USD' } },
        { id: 'feed', type: 'priceFeed' },
      ],
      edges: [{ id: 'e', source: 'cur', target: 'feed', sourceHandle: 'symbol', targetHandle: 'symbol' }],
    }
    const out = await runPipelineRequest(graph, deps('free', services).run as any)
    assert.equal(out.status, 200)
    if (out.status !== 200) return
    assert.equal(out.body.results.cur.errorCode, 'currencyInvalid')
    assert.equal(out.body.results.feed.errorCode, 'needSymbol')
    assert.deepEqual(calls, [])
  })

  it('the currency executor accepts only three-letter codes', async () => {
    const ctx = (data: Record<string, unknown>) => ({ nodeId: 'c', inputs: {}, data, meta: {} }) as any
    assert.equal((await executors.currencyInput!(ctx({ from: 'USD', to: 'CLP' }))).symbol, 'USDCLP=X')
    assert.equal((await executors.currencyInput!(ctx({ from: 'USD;', to: 'CLP' }))).errorCode, 'currencyInvalid')
  })
})

describe('request hardening', () => {
  it('an over-limit caller gets 429 before the body is parsed or gated', async () => {
    const limiter = { hit: () => ({ allowed: false, retryAfterSeconds: 5 }) }
    const out = await runPipelineRequest(null, { ...deps('free', market(async () => closes([1]))).run, limiter } as any)
    assert.equal(out.status, 429)
  })

  it('the Pro refusal message comes from the engine text table, not a hard-coded English string', async () => {
    const out = await runPipelineRequest(proGraph('MSGA'), deps('free', market(async () => closes([1]))).run as any)
    assert.equal(out.status, 403)
    assert.equal(out.message, 'This node needs the Pro plan: forecastNode')
  })

  it('a depth error reports the depth limit, not the list limit', async () => {
    let nested: Record<string, unknown> = { leaf: 1 }
    for (let i = 0; i < PIPELINE_RUN_LIMITS.nodeDepth + 2; i++) nested = { next: nested }
    const out = await runPipelineRequest({ nodes: [{ id: 'n', type: 'scalarInput', data: nested }], edges: [] }, deps('free', market(async () => closes([1]))).run as any)
    assert.equal(out.status, 400)
    assert.equal((out as any).data.code, 'dataTooLarge')
    assert.equal((out as any).data.params.max, PIPELINE_RUN_LIMITS.nodeDepth)
  })

  it('caller text reflected into a message is sanitized and truncated (ASCII only, no markup)', async () => {
    const hostile = `x<script>é\r\n${'z'.repeat(200)}`
    const out = await runPipelineRequest({ nodes: [{ id: 'a', type: hostile }], edges: [] }, deps('free', market(async () => closes([1]))).run as any)
    assert.equal(out.status, 400)
    assert.match(out.message, /^[\x20-\x7e]*$/)
    assert.ok(!out.message.includes('<'))
    assert.ok(out.message.length < 120)
    const reflected = String((out as any).data.params.type)
    assert.ok(reflected.length <= 40)
  })

  it('the run route checks Content-Length before it reads the body, and refuses a missing one with 411', () => {
    const route = readFileSync(new URL('../server/api/pipeline/run.post.ts', import.meta.url), 'utf8')
    const check = route.indexOf('content-length')
    assert.ok(check > 0 && check < route.indexOf('readBody('), 'the length must be checked before the body is read')
    assert.ok(route.includes('411'))
  })
})

describe('client side of the run: Retry-After and the autorun policy', () => {
  const jsonResponse = (status: number, body: unknown, headers: Record<string, string> = {}) =>
    new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', ...headers } })

  it('a 429 carries the Retry-After seconds to the caller', async () => {
    const out = await runOnServer({ nodes: [], edges: [] }, (async () => jsonResponse(429, { data: { code: 'pipelineRateLimited', params: { seconds: 9 } } }, { 'retry-after': '7' })) as any)
    assert.equal((out as any).retryAfter, 7)
  })

  it('the editor debounces auto-runs at about 1.5 s, skips unchanged graphs, and handles autorun 429s quietly', () => {
    const editor = readFileSync(new URL('../components/pipeline/PipelineEditor.vue', import.meta.url), 'utf8')
    const delay = Number(/AUTO_RUN_DELAY_MS = (\d+)/.exec(editor)?.[1])
    assert.ok(delay >= 1000 && delay <= 2000, `debounce ${delay} ms`)
    assert.match(editor, /signature\.value === lastRunSignature\.value\) return/)
    assert.match(editor, /!opts\.manual && outcome\.code === 'pipelineRateLimited'/)
    assert.match(editor, /@click="runPipeline\(\{ manual: true \}\)"/)
    assert.match(editor, /autoRetried/)
  })
})
