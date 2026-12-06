// Server side of POST /api/pipeline/run and GET /api/pipeline/entitlements.
// Everything here takes its inputs as arguments (cookie header, KV, data services, clock) so the
// tests can drive it without h3 or Cloudflare. The routes in server/api/pipeline/ are thin wrappers.
import { DEFAULT_PLAN, canUseNode, canUseTemplate, lockedNodeTypes, type PlanId } from '../../utils/billing/plans.ts'
import { executePipeline } from '../../utils/pipeline/runner.ts'
import { validatePlan } from '../../utils/pipeline/plan.ts'
import { nodeDefinitions } from '../../utils/pipeline/nodeDefinitions.ts'
import { templates } from '../../utils/pipeline/templates.ts'
import { formatEngineError, type EngineErrorCode, type ErrorParams } from '../../utils/pipeline/errors.ts'
import type { PipelineData, PipelineNode, PipelineEdge, PipelineSpec } from '../../utils/pipeline/types.ts'
import { createRateLimiter } from '../../utils/auth/rateLimit.ts'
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
  /** Distinct symbols that symbolInput / priceFeed nodes may name. */
  symbols: 10,
  /** Items in any array inside a node's data (e.g. portfolio weights). */
  listItems: 100,
  nodeDepth: 6,
  nodeIdLength: 64,
} as const

/** Runs per caller per minute. Per isolate, like the auth limiter: a brake, not a global quota. */
export const pipelineRunLimiter = createRateLimiter({ max: 20, windowMs: 60_000 })

const isObject = (x: unknown): x is Record<string, any> => typeof x === 'object' && x !== null && !Array.isArray(x)

/** Rejects node data that holds oversized lists or nests too deeply. */
function checkNodeData(value: unknown, index: number, depth = 0): void {
  if (depth > PIPELINE_RUN_LIMITS.nodeDepth) throw new InputError('dataTooLarge', { index, max: PIPELINE_RUN_LIMITS.listItems })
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
      symbols.add(normalizeSymbol(n.data.symbol))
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
  return { plan: await accountPlanFor(db, account), account }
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
export type RunFailure = { status: 400 | 403 | 429 | 502; message: string; data: Record<string, any>; retryAfter?: number }
export type RunOutcome = { status: 200; body: { results: Record<string, any> } } | RunFailure

function engineFailure(status: RunFailure['status'], code: EngineErrorCode, params?: ErrorParams, retryAfter?: number): RunFailure {
  return {
    status,
    message: formatEngineError(code, params),
    data: { code, ...(params ? { params } : {}) },
    ...(retryAfter !== undefined ? { retryAfter } : {}),
  }
}

/**
 * Validates, gates and runs a pipeline. Order: validate (400), Pro gate (403, nothing runs),
 * rate limit (429), execute. If every market-data call failed upstream, the run is 502 instead of
 * a page of identical node errors.
 */
export async function runPipelineRequest(body: unknown, deps: RunDeps): Promise<RunOutcome> {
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
      message: `This node needs the Pro plan: ${locked.join(', ')}`,
      data: { code: 'PRO_REQUIRED', nodes: locked },
    }
  }

  const limit = (deps.limiter ?? pipelineRunLimiter).hit(deps.rateKey)
  if (!limit.allowed) return engineFailure(429, 'pipelineRateLimited', { seconds: limit.retryAfterSeconds }, limit.retryAfterSeconds)

  const data = deps.data()
  let calls = 0
  let upstreamFailures = 0
  const tally = async <T>(call: () => Promise<T>): Promise<T> => {
    calls++
    try {
      return await call()
    } catch (err) {
      // A 404 is an answer about the symbol; anything else means the data service did not answer.
      if (!(err instanceof DataError) || err.status >= 500) upstreamFailures++
      throw err
    }
  }
  const services: PipelineData = {
    history: (symbol, range, interval) => tally(() => data.history(symbol, range, interval)),
    fundamentals: (symbol, asOf) => tally(() => data.fundamentals(symbol, asOf)),
    fundamentalsHistory: symbol => tally(() => data.fundamentalsHistory(symbol)),
    news: symbol => tally(() => data.news(symbol)),
  }

  const execute = deps.execute ?? executePipeline
  const results = await execute(spec, { plan: deps.plan, services })
  if (calls > 0 && upstreamFailures === calls) return engineFailure(502, 'pipelineUpstream')
  return { status: 200, body: { results } }
}
