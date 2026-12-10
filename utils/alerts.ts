import type { AlertCondition } from './types.ts'
import { getAlerts, saveAlerts } from './store.ts'
import { getQuote } from './yahoo.ts'
import type { KvEnv } from './auth/kv.ts'

const QUOTE_CONCURRENCY = 8

/**
 * Checks only this account's untriggered alerts. `userId` must come from the server-side session.
 * Each distinct symbol is quoted once (a few at a time) and the latest list is re-read before writing so concurrent edits survive.
 */
export async function checkAlerts(userId: string, env?: KvEnv) {
  const all = await getAlerts(userId, env)
  const pending = all.filter(a => !a.triggered)
  const symbols = [...new Set(pending.map(a => a.symbol))]
  const prices = new Map<string, number>()

  for (let i = 0; i < symbols.length; i += QUOTE_CONCURRENCY) {
    const chunk = symbols.slice(i, i + QUOTE_CONCURRENCY)
    const settled = await Promise.allSettled(chunk.map(s => getQuote(s)))
    settled.forEach((r, j) => {
      const price = r.status === 'fulfilled' ? r.value.regularMarketPrice : null
      if (typeof price === 'number' && Number.isFinite(price)) prices.set(chunk[j]!, price)
      else console.warn(`Alert check failed for ${chunk[j]}:`, r.status === 'rejected' ? r.reason : 'no price')
    })
  }

  const now = new Date().toISOString()
  const results: { alert: AlertCondition; currentPrice: number; triggered: boolean }[] = []
  for (const alert of pending) {
    const currentPrice = prices.get(alert.symbol)
    if (currentPrice === undefined) continue
    const triggered = alert.type === 'above' ? currentPrice >= alert.targetPrice : currentPrice <= alert.targetPrice
    results.push({ alert: { ...alert, triggered, lastChecked: now }, currentPrice, triggered })
  }

  if (results.length) {
    // Re-read so edits made while quotes were loading (delete, re-arm, add) are not overwritten;
    // only the checked alerts that still exist and are still pending get their new state.
    const checked = new Map(results.map(r => [r.alert.id, r.alert]))
    const latest = await getAlerts(userId, env)
    let changed = false
    for (const a of latest) {
      const c = checked.get(a.id)
      if (!c || a.triggered) continue
      a.triggered = c.triggered
      a.lastChecked = c.lastChecked
      changed = true
    }
    if (changed) await saveAlerts(userId, latest, env)
  }
  return results
}
