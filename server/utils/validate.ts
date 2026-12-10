// Shared input validators for API routes. Pure functions (no h3 globals) so they can be unit tested.
// A rejected input throws InputError; toHttpError (services.ts) turns it into a 400 with its code.
import type { EngineErrorCode, ErrorParams } from '../../utils/pipeline/errors'

export class InputError extends Error {
  code: EngineErrorCode
  params?: ErrorParams
  constructor(code: EngineErrorCode, params?: ErrorParams) {
    super(code)
    this.name = 'InputError'
    this.code = code
    this.params = params
  }
}

import { SYMBOL_PATTERN } from '../../utils/symbolPattern.ts'
export { SYMBOL_PATTERN }
export const PRICE_MAX = 1_000_000_000

export const HISTORY_RANGES = ['1d', '5d', '1mo', '3mo', '6mo', '1y', '5y'] as const
export const HISTORY_INTERVALS = ['1m', '5m', '15m', '1h', '1d'] as const
export const KALMAN_RANGES = ['3mo', '6mo', '1y', '5y'] as const
export { SCREENER_SORT_KEYS, SCREENER_SORT_DIRS } from '../../utils/screenerUniverse.ts'
export const TEXT_MAX = 100
export const PIPELINE_QUERY_MAX = 2000

/** A query value must be one string: arrays (?a=1&a=2) and objects are refused. */
export function singleString(value: unknown, name: string): string | undefined {
  if (value === undefined || value === null) return undefined
  if (typeof value !== 'string') throw new InputError('paramInvalid', { name })
  return value
}

/** Uppercased symbol, or InputError when it does not match SYMBOL_PATTERN. */
export function normalizeSymbol(raw: string): string {
  const symbol = raw.trim().toUpperCase()
  if (!SYMBOL_PATTERN.test(symbol)) throw new InputError('symbolInvalid', { symbol: raw.trim().slice(0, 20) })
  return symbol
}

/** Required single symbol. `requiredCode` lets a route keep its own "missing" message. */
export function requiredSymbol(value: unknown, requiredCode: EngineErrorCode = 'symbolRequired'): string {
  const raw = singleString(value, 'symbol')?.trim()
  if (!raw) throw new InputError(requiredCode)
  return normalizeSymbol(raw)
}

/** Optional single symbol: undefined when absent or blank. */
export function optionalSymbol(value: unknown): string | undefined {
  const raw = singleString(value, 'symbol')?.trim()
  return raw ? normalizeSymbol(raw) : undefined
}

/** Comma-separated symbols, at least one and at most `max`. Empty entries are ignored. */
export function symbolList(value: unknown, max: number): string[] {
  const text = singleString(value, 'symbols')
  const list = (text ?? '').split(',').map(s => s.trim()).filter(Boolean)
  if (list.length === 0) throw new InputError('symbolsRequired')
  if (list.length > max) throw new InputError('tooManySymbols', { max })
  return list.map(normalizeSymbol)
}

/** One of `allowed`, or undefined when the parameter is absent or blank. */
export function optionOf<T extends string>(value: unknown, name: string, allowed: readonly T[]): T | undefined {
  const raw = singleString(value, name)
  if (raw === undefined || raw === '') return undefined
  if (!(allowed as readonly string[]).includes(raw)) throw new InputError('optionInvalid', { name, allowed: allowed.join(', ') })
  return raw as T
}

/** A finite number in [min, max], or undefined when absent or blank. */
export function numberIn(value: unknown, name: string, min: number, max: number): number | undefined {
  const raw = singleString(value, name)
  if (raw === undefined || raw.trim() === '') return undefined
  const n = Number(raw)
  if (!Number.isFinite(n) || n < min || n > max) throw new InputError('numberInvalid', { name, min, max })
  return n
}

/** A finite number in [min, max] from a JSON number or numeric string. Throws numberInvalid otherwise. */
export function boundedNumber(value: unknown, name: string, min: number, max: number): number {
  const n = typeof value === 'number' ? value : typeof value === 'string' && value.trim() !== '' ? Number(value) : NaN
  if (!Number.isFinite(n) || n < min || n > max) throw new InputError('numberInvalid', { name, min, max })
  return n
}

/** Trimmed text of at most `max` characters. Undefined when blank, unless `requiredCode` makes it required. */
export function optionalText(value: unknown, name: string, max: number, requiredCode?: EngineErrorCode): string | undefined {
  const raw = singleString(value, name)?.trim()
  if (!raw) {
    if (requiredCode) throw new InputError(requiredCode)
    return undefined
  }
  if (raw.length > max) throw new InputError('textTooLong', { name, max })
  return raw
}

/** Pipeline request body: `{ query }` must be a non-empty string of at most PIPELINE_QUERY_MAX characters. */
export function pipelineQuery(body: unknown): string {
  const query = (body as { query?: unknown } | null | undefined)?.query
  if (typeof query !== 'string' || query.trim() === '') throw new InputError('describePipeline')
  if (query.length > PIPELINE_QUERY_MAX) throw new InputError('queryTooLong', { max: PIPELINE_QUERY_MAX })
  return query
}

/** A `YYYY-MM-DD` date, or undefined when absent or blank. Throws asOfFormat otherwise. */
export function isoDate(value: unknown, name: string): string | undefined {
  const raw = singleString(value, name)
  if (raw === undefined || raw === '') return undefined
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw) || Number.isNaN(Date.parse(raw))) throw new InputError('asOfFormat')
  return raw
}
