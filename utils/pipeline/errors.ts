/**
 * User-visible errors carry a stable `errorCode` plus `errorParams`. The English `error` text is kept
 * as the fallback (and for tests/logs); the UI shows t(`engine.${errorCode}`, errorParams) instead.
 * Every code here needs a key in i18n/locales/{en,es}/engine.ts (test/engine-i18n.test.ts checks it).
 */
export type ErrorParams = Record<string, string | number>

/** English text for each code. `{name}` is replaced by the matching param. */
export const ENGINE_ERRORS = {
  // Pipeline runner
  fetchFailed: 'Fetch failed',
  httpStatus: 'HTTP {status}',
  unexpectedResponse: 'Unexpected response format',
  noPriceHistory: 'No price history for this symbol',
  needPoints: 'Need at least {count} price points',
  needPointsWindow: 'Need at least {count} price points in this window',
  needPointsForecast: 'Need at least {count} price points to forecast',
  pricesPositive: 'Prices must be positive',
  needPriceSeries: 'Need a price series',
  needSymbol: 'Need a symbol',
  connectSymbol: 'Connect a symbol',
  connectPriceSeries: 'Connect a price series',
  connectTwoInputs: 'Connect two inputs',
  connectOneInput: 'Connect at least one input',
  connectValue: 'Connect a value',
  divisionByZero: 'Division by zero',
  cannotCombine: 'Cannot combine these inputs',
  weightsZero: 'Weights must add up to more than zero',
  forecastFailed: 'Forecast failed',
  fundamentalsFetchFailed: 'Fundamentals fetch failed',
  fairValueFetchFailed: 'Fair value fetch failed',
  newsFetchFailed: 'News fetch failed',
  unexpectedNewsFormat: 'Unexpected news format',
  notEnoughFundamentalHistory: 'Not enough fundamental history to estimate fair value',
  unknownNodeType: 'Unknown node type',
  proRequired: 'This node needs the Pro plan',
  circularConnection: 'Circular connection',
  unknownError: 'Something went wrong',
  // AI planner
  describePipeline: 'Describe the pipeline you want to build, e.g. "AAPL chart with SMA 20" or "BTC-USD candles"',
  aiNotConfigured: 'GROQ_API_KEY not configured',
  queryTooLong: 'Query too long (max {max} characters)',
  aiTimeout: 'The AI service timed out',
  aiUnreachable: 'Could not reach the AI service',
  aiRateLimited: 'Rate limited. Try again in a moment.',
  aiRateLimitedWait: 'Rate limited. Try again in about {seconds} seconds.',
  aiQuotaReached: 'You have used all {limit} AI generations for today. The quota resets at 00:00 UTC. You can still build pipelines by hand or from a template.',
  aiServiceError: 'AI service error {status}',
  aiNoJson: 'AI response contained no JSON',
  aiInvalidPlan: 'Invalid pipeline from AI: {reason}',
  aiNoModel: 'No configured AI model is available',
  // Reasons a generated plan is rejected (shown inside aiInvalidPlan)
  planNotObject: 'Plan is not an object',
  planNoNodes: 'Plan has no nodes',
  planNoEdges: 'Plan has no edge list',
  planNodeNoType: 'Node {index} has no type',
  planUnknownNodeType: 'Unknown node type "{type}"',
  planNodeDataInvalid: 'Node {index} data is not an object',
  planEdgeNotObject: 'Edge {index} is not an object',
  planEdgeOutOfRange: 'Edge {index} points outside the node list',
  planEdgeSelf: 'Edge {index} connects a node to itself',
  planNoOutput: '"{type}" has no output "{handle}"',
  planNoInput: '"{type}" has no input "{handle}"',
  planCannotConnect: 'Cannot connect {from} to {to} ({source} → {target})',
  planInputTaken: 'Input "{handle}" of node {node} has two edges',
  // API routes
  symbolRequired: 'symbol parameter required',
  symbolsRequired: 'symbol or symbols parameter required',
  asOfFormat: 'asOf must be YYYY-MM-DD',
  tooManySymbols: 'At most {max} symbols per request',
  queryRequired: 'q parameter required (min 1 char)',
  idRequired: 'id parameter required',
  alertFieldsRequired: 'symbol, type, and targetPrice required',
  alertTypeInvalid: 'type must be "above" or "below"',
  portfolioFieldsRequired: 'symbol, shares, and avgPrice required',
  notEnoughData: 'Not enough historical data',
  upstreamError: 'Data service error: {message}',
  symbolInvalid: 'Invalid symbol "{symbol}": use 1-15 characters A-Z, 0-9, ., ^, = or -',
  paramInvalid: '{name} must be a single value',
  optionInvalid: '{name} must be one of: {allowed}',
  numberInvalid: '{name} must be a number from {min} to {max}',
  textTooLong: '{name} must be at most {max} characters',
  // Accounts and per-account data
  authRequired: 'Sign in to continue',
  billingUnavailable: 'Payments are not available right now',
  billingProviderInvalid: 'Choose a payment provider',
  alreadyPro: 'This account already has Pro',
  cancelUnsupported: 'This payment cannot be canceled here',
  invalidCredentials: 'Wrong username or password',
  usernameInvalid: 'Username must be 3-32 characters: a-z, 0-9, _, . or -',
  passwordInvalid: 'Password must be 8-128 characters',
  usernameTaken: 'That username is taken',
  googleTaken: 'That Google account is already used by another Kalmate account, or this account already has one',
  googleFailed: 'Google sign-in failed. Reload the page and try again.',
  authRateLimited: 'Too many attempts. Try again in a few minutes.',
  holdingNotFound: 'Position not found',
  alertNotFound: 'Alert not found',
  listFull: 'At most {max} entries are allowed',
  // Pipeline run API (server/api/pipeline/run.post.ts)
  bodyTooLarge: 'Request body too large (max {max} bytes)',
  graphTooLarge: 'At most {max} nodes per pipeline',
  graphTooManyEdges: 'At most {max} connections per pipeline',
  dataTooLarge: 'Node {index} has too many items (max {max} per list)',
  nodeIdInvalid: 'Node ids must be unique text of at most 64 characters',
  pipelineRateLimited: 'Too many runs. Try again in about {seconds} seconds.',
  pipelineUpstream: 'Market data is unavailable right now. Try again shortly.',
  pipelineUnreachable: 'Could not reach the server. Check your connection and try again.',
  proNodesRequired: 'This node needs the Pro plan: {nodes}',
  tooManyUpstreamCalls: 'At most {max} market-data requests per run',
  currencyInvalid: 'Currency codes must be three letters, A-Z',
} as const

export type EngineErrorCode = keyof typeof ENGINE_ERRORS

export const ENGINE_ERROR_CODES = Object.keys(ENGINE_ERRORS) as EngineErrorCode[]

export function isEngineErrorCode(code: unknown): code is EngineErrorCode {
  return typeof code === 'string' && Object.prototype.hasOwnProperty.call(ENGINE_ERRORS, code)
}

/** English message for a code with its params filled in. */
export function formatEngineError(code: EngineErrorCode, params?: ErrorParams): string {
  return ENGINE_ERRORS[code].replace(/\{(\w+)\}/g, (_, k) => String(params?.[k] ?? ''))
}

export type CodedError = { error: string; errorCode: EngineErrorCode; errorParams?: ErrorParams }

/** `{ error, errorCode, errorParams }`, ready to spread into a node result or API response. */
export function codedError(code: EngineErrorCode, params?: ErrorParams): CodedError {
  return params
    ? { error: formatEngineError(code, params), errorCode: code, errorParams: params }
    : { error: formatEngineError(code), errorCode: code }
}

/** Thrown inside executors; the runner turns it into a coded node result. */
export class PipelineError extends Error {
  code: EngineErrorCode
  params?: ErrorParams
  constructor(code: EngineErrorCode, params?: ErrorParams, message?: string) {
    super(message ?? formatEngineError(code, params))
    this.name = 'PipelineError'
    this.code = code
    this.params = params
  }
}

/** Coded result for anything thrown: a PipelineError keeps its code, other errors use `fallback`. */
export function errorFrom(e: unknown, fallback: EngineErrorCode): CodedError {
  if (e instanceof PipelineError) {
    return { error: e.message, errorCode: e.code, ...(e.params ? { errorParams: e.params } : {}) }
  }
  // Other errors (network, parsing) keep their raw text as fallback but show the generic translated code.
  const message = (e as any)?.message
  return { ...codedError(fallback), ...(message ? { error: String(message) } : {}) }
}

/** Error for a failed API response: uses the route's own code (`data.code`) when it has one. */
export function apiFailure(body: any, status: number): PipelineError {
  const code = body?.data?.code
  if (isEngineErrorCode(code)) return new PipelineError(code, body.data.params, body?.statusMessage)
  return new PipelineError('httpStatus', { status }, body?.statusMessage || undefined)
}

/** Text to show: the translation of `errorCode` when there is one, else the English `error`. */
export function localizedError(
  src: { error?: unknown; errorCode?: unknown; errorParams?: ErrorParams } | null | undefined,
  t: (key: string, params?: any) => string,
  te: (key: string) => boolean,
): string {
  if (!src) return ''
  const code = src.errorCode
  if (isEngineErrorCode(code) && te(`engine.${code}`)) {
    const params: Record<string, any> = { ...src.errorParams }
    // A rejected plan carries its own coded reason; translate it too.
    const rc = params.reasonCode
    if (isEngineErrorCode(rc) && te(`engine.${rc}`)) params.reason = t(`engine.${rc}`, params)
    return t(`engine.${code}`, params)
  }
  return typeof src.error === 'string' ? src.error : ''
}
