// Browser-only portfolio and alert data. Nothing here talks to the server: each
// visitor's holdings and alerts live in their own localStorage under versioned keys.
// Pure functions only (no DOM access), so they can be unit tested under node:test.
import type { AlertCondition, PortfolioHolding } from './types'

export const PORTFOLIO_KEY = 'kalmate.portfolio.v1'
export const ALERTS_KEY = 'kalmate.alerts.v1'
export const MAX_NOTES_LENGTH = 500
export const SYMBOL_PATTERN = /^[A-Z0-9.^=\-]{1,15}$/

type StorageLike = Pick<Storage, 'getItem' | 'setItem'>

/** Uppercased, trimmed symbol, or null when it does not match SYMBOL_PATTERN. */
export function normalizeSymbol(input: unknown): string | null {
  if (typeof input !== 'string') return null
  const symbol = input.trim().toUpperCase()
  return SYMBOL_PATTERN.test(symbol) ? symbol : null
}

/** A finite number above zero, from a number or a numeric string. Empty strings are rejected. */
export function positiveNumber(input: unknown): number | null {
  const n = typeof input === 'string' ? (input.trim() === '' ? Number.NaN : Number(input)) : input
  return typeof n === 'number' && Number.isFinite(n) && n > 0 ? n : null
}

function validNotes(input: unknown): string | undefined | null {
  if (input == null || input === '') return undefined
  if (typeof input !== 'string' || input.length > MAX_NOTES_LENGTH) return null
  return input
}

/** Validated holding from user input, or null when any field is invalid. */
export function buildHolding(input: Record<string, unknown>, id: string, createdAt: string): PortfolioHolding | null {
  const symbol = normalizeSymbol(input.symbol)
  const shares = positiveNumber(input.shares)
  const avgPrice = positiveNumber(input.avgPrice)
  const notes = validNotes(input.notes)
  if (!symbol || shares == null || avgPrice == null || notes === null) return null
  const holding: PortfolioHolding = { id, symbol, shares, avgPrice, createdAt }
  if (notes !== undefined) holding.notes = notes
  return holding
}

/** Validated alert from user input, or null when any field is invalid. */
export function buildAlert(input: Record<string, unknown>, id: string, createdAt: string): AlertCondition | null {
  const symbol = normalizeSymbol(input.symbol)
  const targetPrice = positiveNumber(input.targetPrice)
  if (!symbol || targetPrice == null || (input.type !== 'above' && input.type !== 'below')) return null
  return { id, symbol, type: input.type, targetPrice, triggered: false, createdAt }
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}

/** Keeps only well-formed stored holdings; anything else is dropped rather than shown. */
export function parseHoldings(raw: unknown): PortfolioHolding[] {
  if (!Array.isArray(raw)) return []
  const out: PortfolioHolding[] = []
  for (const item of raw) {
    if (!isRecord(item) || typeof item.id !== 'string' || !item.id || typeof item.createdAt !== 'string') continue
    const holding = buildHolding(item, item.id, item.createdAt)
    if (holding) out.push(holding)
  }
  return out
}

/** Keeps only well-formed stored alerts. */
export function parseAlerts(raw: unknown): AlertCondition[] {
  if (!Array.isArray(raw)) return []
  const out: AlertCondition[] = []
  for (const item of raw) {
    if (!isRecord(item) || typeof item.id !== 'string' || !item.id || typeof item.createdAt !== 'string') continue
    const alert = buildAlert(item, item.id, item.createdAt)
    if (!alert) continue
    alert.triggered = item.triggered === true
    if (typeof item.lastChecked === 'string') alert.lastChecked = item.lastChecked
    out.push(alert)
  }
  return out
}

/** Reads and parses one list. Missing storage, bad JSON or a thrown accessor all yield an empty list. */
export function readList<T>(storage: StorageLike | null | undefined, key: string, parse: (raw: unknown) => T[]): T[] {
  try {
    const raw = storage?.getItem(key)
    return raw ? parse(JSON.parse(raw)) : []
  } catch {
    return []
  }
}

/** Writes one list. Returns false when storage is missing or refuses the write (quota, private mode). */
export function writeList<T>(storage: StorageLike | null | undefined, key: string, items: T[]): boolean {
  try {
    if (!storage) return false
    storage.setItem(key, JSON.stringify(items))
    return true
  } catch {
    return false
  }
}

/** localStorage when the browser exposes it, else null. Accessing it can throw in sandboxed frames. */
export function browserStorage(): Storage | null {
  try {
    return typeof window !== 'undefined' && window.localStorage ? window.localStorage : null
  } catch {
    return null
  }
}

/** Random id that also works outside secure contexts, where crypto.randomUUID is absent. */
export function newId(): string {
  const c = globalThis.crypto as Crypto | undefined
  if (c && typeof c.randomUUID === 'function') return c.randomUUID()
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

export interface AlertCheck {
  alert: AlertCondition
  currentPrice: number
  triggered: boolean
}

/**
 * Checks untriggered alerts against known prices. Alerts without a price are left untouched.
 * Returns the full updated list (for storage) and one result per checked alert.
 */
export function evaluateAlerts(
  alerts: AlertCondition[],
  prices: Record<string, number>,
  checkedAt: string,
): { alerts: AlertCondition[], results: AlertCheck[] } {
  const results: AlertCheck[] = []
  const next = alerts.map((alert) => {
    const currentPrice = alert.triggered ? undefined : prices[alert.symbol]
    if (currentPrice == null || !Number.isFinite(currentPrice)) return alert
    const triggered = alert.type === 'above' ? currentPrice >= alert.targetPrice : currentPrice <= alert.targetPrice
    const updated: AlertCondition = { ...alert, triggered, lastChecked: checkedAt }
    results.push({ alert: updated, currentPrice, triggered })
    return updated
  })
  return { alerts: next, results }
}
