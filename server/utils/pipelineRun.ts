// Server side of POST /api/pipeline/run and GET /api/pipeline/entitlements.
// Everything here takes its inputs as arguments (cookie header, KV, data services, clock) so the
// tests can drive it without h3 or Cloudflare. The routes in server/api/pipeline/ are thin wrappers.
import { DEFAULT_PLAN, canUseNode, canUseTemplate, lockedNodeTypes, type PlanId } from '../../utils/billing/plans.ts'
import { executePipeline } from '../../utils/pipeline/runner.ts'
import { validatePlan } from '../../utils/pipeline/plan.ts'
import { nodeDefinitions } from '../../utils/pipeline/nodeDefinitions.ts'
import { templates } from '../../utils/pipeline/templates.ts'
import { formatEngineError, PipelineError, type EngineErrorCode, type ErrorParams } from '../../utils/pipeline/errors.ts'
import type { PipelineData, PipelineNode, PipelineEdge, PipelineSpec } from '../../utils/pipeline/types.ts'
import { createRateLimiter } from '../../utils/auth/rateLimit.ts'
import { effectivePlan } from '../../utils/billing/trial.ts'
import { lookupSession, accountPlanFor, readSessionCookie, type AccountUser } from '../../utils/auth/accounts.ts'
import type { KvLike } from '../../utils/auth/kv.ts'
import type { AccountDb } from '../../utils/auth/users.ts'
import { DataError } from '../../utils/dataError.ts'
import { InputError, normalizeSymbol } from './validate.ts'

/** Upper bounds for a run request. Anything above them is refused with 400 before any work starts. */
export const PIPELINE_RUN_LIMITS = {
  bodyBytes: 64 * 1024,
  nodes: 60,
  edges: 200,
  /** Distinct symbols a run may fetch (every node that resolves one counts, not only the input nodes). */
  symbols: 10,
  /** Distinct market-data requests a run may make upstream. Same request from many nodes is one call. */
  upstreamCalls: 20,
  /** Items in any array inside a node's data (e.g. portfolio weights). */
  listItems: 100,
  nodeDepth: 6,
  nodeIdLength: 64,
} as const

/** Runs per caller per minute. Per isolate, like the auth limiter: a brake, not a global quota. */
export const pipelineRunLimiter = createRateLimiter({ max: 20, windowMs: 60_000 })

/** The symbol a request is counted under: `X.SN` (the Santiago listing of X) counts as `X`. */
export function symbolBase(symbol: string): string {
  return symbol.length > 3 && symbol.endsWith('.SN') ? symbol.slice(0, -3) : symbol
}

const isObject = (x: unknown): x is Record<string, any> => typeof x === 'object' && x !== null && !Array.isArray(x)

/** Rejects node data that holds oversized lists or nests too deeply. */
function checkNodeData(value: unknown, index: number, depth = 0): void {
  if (depth > PIPELINE_RUN_LIMITS.nodeDepth) throw new InputError('dataTooLarge', { index, max: PIPELINE_RUN_LIMITS.nodeDepth })
  if (Array.isArray(value)) {
    if (value.length > PIPELINE_RUN_LIMITS.listItems) throw new InputError('dataTooLarge', { index, max: PIPELINE_RUN_LIMITS.listItems })
    for (const x of value) checkNodeData(x, index, depth + 1)
  } else if (isObject(value)) {
    for (const x of Object.values(value)) checkNodeData(x, index, depth + 1)
  }
}

/**
 * Parses a run body into a spec the runner accepts. Throws InputError (400) for anything malformed,
 * unknown, or over a bound. Node types, ports and connection types are checked by validatePlan, the
 * same check the AI planner uses. Symbols are taken from the graph, not from a separate field.
 */
export function parseRunGraph(body: unknown): PipelineSpec {
  if (!isObject(body)) throw new InputError('planNotObject')
  const { nodes, edges } = body
  if (!Array.isArray(nodes) || nodes.length === 0) throw new InputError('planNoNodes')
  if (nodes.length > PIPELINE_RUN_LIMITS.nodes) throw new InputError('graphTooLarge', { max: PIPELINE_RUN_LIMITS.nodes })
  if (!Array.isArray(edges)) throw new InputError('planNoEdges')
  if (edges.length > PIPELINE_RUN_LIMITS.edges) throw new InputError('graphTooManyEdges', { max: PIPELINE_RUN_LIMITS.edges })

  const index = new Map<string, number>()
  nodes.forEach((n, i) => {
    if (!isObject(n) || typeof n.id !== 'string' || n.id === '' || n.id.length > PIPELINE_RUN_LIMITS.nodeIdLength || index.has(n.id)) {
      throw new InputError('nodeIdInvalid')
    }
    index.set(n.id, i)
    if (typeof n.type !== 'string') throw new InputError('planNodeNoType', { index: i })
    if (n.data !== undefined && !isObject(n.data)) throw new InputError('planNodeDataInvalid', { index: i })
    checkNodeData(n.data, i)
  })

  const planEdges = edges.map((e, i) => {
    if (!isObject(e)) throw new InputError('planEdgeNotObject', { index: i })
    const source = index.get(e.source)
    const target = index.get(e.target)
    if (source === undefined || target === undefined) throw new InputError('planEdgeOutOfRange', { index: i })
    return { source, target, sourceHandle: e.sourceHandle, targetHandle: e.targetHandle }
  })

  const check = validatePlan({
    nodes: nodes.map(n => ({ type: n.type, data: n.data })),
    edges: planEdges,
  })
  if (!check.ok) throw new InputError(check.reasonCode, check.reasonParams)

  const symbols = new Set<string>()
  for (const n of nodes) {
    if ((n.type === 'symbolInput' || n.type === 'priceFeed') && typeof n.data?.symbol === 'string' && n.data.symbol.trim()) {
      symbols.add(symbolBase(normalizeSymbol(n.data.symbol)))
    }
  }
  if (symbols.size > PIPELINE_RUN_LIMITS.symbols) throw new InputError('tooManySymbols', { max: PIPELINE_RUN_LIMITS.symbols })

  const pipelineNodes: PipelineNode[] = nodes.map(n => ({
    id: n.id,
    type: n.type,
    position: { x: 0, y: 0 },
    data: n.data ?? {},
  }))
  const pipelineEdges: PipelineEdge[] = edges.map((e, i) => ({
    id: typeof e.id === 'string' ? e.id : `e${i}`,
    source: e.source,
    target: e.target,
    sourceHandle: e.sourceHandle,
    targetHandle: e.targetHandle,
  }))
  return { nodes: pipelineNodes, edges: pipelineEdges }
}

/** Plan and account for the request's session cookie. No valid session means Free; the cookie claim is never read. */
export interface SessionView {
  plan: PlanId
  account: AccountUser | null
}

export async function sessionPlan(cookieHeader: string | null | undefined, kv: KvLike, db: AccountDb): Promise<SessionView> {
  const account = await lookupSession(kv, readSessionCookie(cookieHeader))
  if (!account) return { plan: DEFAULT_PLAN, account: null }
  return { plan: (await effectivePlan(await accountPlanFor(db, account), kv, account.id)).plan, account }
}

/** What a plan may use, for the editor's locks. Computed from the node and template pro flags. */
export function entitlementsFor(plan: PlanId) {
  return {
    plan,
    allowedNodes: nodeDefinitions.filter(d => canUseNode(plan, d.type)).map(d => d.type),
    allowedTemplates: templates.filter(t => canUseTemplate(plan, t.id)).map(t => t.id),
  }
}

export interface RunDeps {
  plan: PlanId
  /** Who is running: `user:<id>` for a signed-in account, `ip:<address>` otherwise. */
  rateKey: string
  /** Market data. Called only once the request is allowed to run. */
  data: () => PipelineData
  limiter?: { hit(key: string): { allowed: boolean; retryAfterSeconds: number } }
  /** Replaces the runner in tests, to check it is not called. */
  execute?: typeof executePipeline
}

/** A failed run: `data` is the JSON body (with `code`), `message` the English text, `status` the HTTP status. */
export type RunFailure = { status: 400 | 403 | 422 | 429 | 502; message: string; data: Record<string, any>; retryAfter?: number }
export type RunOutcome = { status: 200; body: { results: Record<string, any> } } | RunFailure

/**
 * Params that end up in the response (and its status text) must not carry caller text verbatim: a
 * node type or symbol is cut to 40 ASCII-safe characters. Header values are ASCII, so this also keeps
 * the status line valid.
 */
function safeParams(params?: ErrorParams): ErrorParams | undefined {
  if (!params) return undefined
  const out: ErrorParams = {}
  for (const [k, v] of Object.entries(params)) {
    out[k] = typeof v === 'string' ? v.replace(/[^A-Za-z0-9 .,_=^:/-]/g, '?').slice(0, 40) : v
  }
  return out
}

/** Upper-cases and checks a symbol before any upstream call. Refusals are node errors, not HTTP failures. */
function checkSymbol(raw: unknown): string {
  const text = String(raw ?? '')
  try {
    return normalizeSymbol(text)
  } catch {
    throw new PipelineError('symbolInvalid', { symbol: text.trim().slice(0, 20) })
  }
}

function engineFailure(status: RunFailure['status'], code: EngineErrorCode, rawParams?: ErrorParams, retryAfter?: number): RunFailure {
  const params = safeParams(rawParams)
  return {
    status,
    message: formatEngineError(code, params),
    data: { code, ...(params ? { params } : {}) },
    ...(retryAfter !== undefined ? { retryAfter } : {}),
  }
}

/**
 * Validates, rate-limits, gates and runs a pipeline. Order: rate limit (429, before any parsing), validate
 * (400), Pro gate (403, nothing runs), execute. Every market-data call goes through one per-run memo that
 * enforces the symbol cap and the upstream call budget, so no node can reach the data service around them.
 * If every market-data call failed upstream, the run is 502 instead of a page of identical node errors.
 */
export async function runPipelineRequest(body: unknown, deps: RunDeps): Promise<RunOutcome> {
  const limit = (deps.limiter ?? pipelineRunLimiter).hit(deps.rateKey)
  if (!limit.allowed) return engineFailure(429, 'pipelineRateLimited', { seconds: limit.retryAfterSeconds }, limit.retryAfterSeconds)

  let spec: PipelineSpec
  try {
    spec = parseRunGraph(body)
  } catch (err) {
    if (err instanceof InputError) return engineFailure(400, err.code, err.params)
    throw err
  }

  const locked = lockedNodeTypes(deps.plan, spec.nodes.map(n => n.type))
  if (locked.length) {
    return {
      status: 403,
      message: formatEngineError('proNodesRequired', { nodes: locked.join(', ') }),
      data: { code: 'PRO_REQUIRED', nodes: locked },
    }
  }

  const data = deps.data()
  const memo = new Map<string, Promise<unknown>>()
  const bases = new Set<string>()
  let upstreamFailures = 0
  type BudgetError = { status: 400 | 422; code: EngineErrorCode; params?: ErrorParams }
  const budget: { error: BudgetError | null } = { error: null }

  /** One upstream request per distinct (kind, symbol, args); later asks share its promise, failures included. */
  const once = <T>(kind: string, raw: unknown, args: unknown[], call: (symbol: string) => Promise<T>): Promise<T> => {
    const symbol = checkSymbol(raw)
    const key = JSON.stringify([kind, symbol, ...args])
    const known = memo.get(key)
    if (known) return known as Promise<T>
    const base = symbolBase(symbol)
    const refuse = (e: BudgetError): never => {
      budget.error ??= e
      throw new PipelineError(e.code, e.params)
    }
    if (!bases.has(base) && bases.size >= PIPELINE_RUN_LIMITS.symbols) {
      return refuse({ status: 400, code: 'tooManySymbols', params: { max: PIPELINE_RUN_LIMITS.symbols } })
    }
    if (memo.size >= PIPELINE_RUN_LIMITS.upstreamCalls) {
      return refuse({ status: 422, code: 'tooManyUpstreamCalls', params: { max: PIPELINE_RUN_LIMITS.upstreamCalls } })
    }
    bases.add(base)
    const pending = call(symbol).catch((err: unknown) => {
      // A 404 is an answer about the symbol; anything else means the data service did not answer.
      if (!(err instanceof DataError) || err.status >= 500) upstreamFailures++
      throw err
    })
    memo.set(key, pending)
    return pending
  }

  const services: PipelineData = {
    history: async (symbol, range, interval) => once('history', symbol, [range, interval], s => data.history(s, range, interval)),
    fundamentals: async (symbol, asOf) => once('fundamentals', symbol, [asOf], s => data.fundamentals(s, asOf)),
    fundamentalsHistory: async symbol => once('fundamentalsHistory', symbol, [], s => data.fundamentalsHistory(s)),
    news: async symbol => once('news', symbol ?? '', [], s => data.news(s)),
  }

  const execute = deps.execute ?? executePipeline
  const results = await execute(spec, { plan: deps.plan, services })
  if (budget.error) return engineFailure(budget.error.status, budget.error.code, budget.error.params)
  if (memo.size > 0 && upstreamFailures === memo.size) return engineFailure(502, 'pipelineUpstream')
  return { status: 200, body: { results } }
}
