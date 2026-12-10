// Per-account portfolio and alerts, stored in KV under keys that include the owner:
//   portfolio:<userId>, alerts:<userId>
// Every function takes the userId first. Callers must get it from the server-side session only
// (never from the request), so one account can never read or change another account's rows.
import type { PortfolioData, PortfolioHolding, AlertCondition } from './types'
import { kvFor, type KvEnv } from './auth/kv.ts'

export const MAX_HOLDINGS = 200
export const MAX_ALERTS = 200

export function portfolioKey(userId: string): string {
  return `portfolio:${userId}`
}

export function alertsKey(userId: string): string {
  return `alerts:${userId}`
}

// Portfolio
export async function getPortfolio(userId: string, env?: KvEnv): Promise<PortfolioData> {
  const raw = await kvFor(env).get(portfolioKey(userId))
  return raw ? JSON.parse(raw) as PortfolioData : { holdings: [] }
}

export async function savePortfolio(userId: string, data: PortfolioData, env?: KvEnv) {
  await kvFor(env).put(portfolioKey(userId), JSON.stringify(data))
}

/** Adds the holding, or returns null when the list is already at MAX_HOLDINGS (checked on the same read that is written). */
export async function addHolding(userId: string, holding: PortfolioHolding, env?: KvEnv): Promise<PortfolioHolding | null> {
  const portfolio = await getPortfolio(userId, env)
  if (portfolio.holdings.length >= MAX_HOLDINGS) return null
  portfolio.holdings.push(holding)
  await savePortfolio(userId, portfolio, env)
  return holding
}

/** True when a holding with that id belonged to this user and was removed. */
export async function removeHolding(userId: string, id: string, env?: KvEnv): Promise<boolean> {
  const portfolio = await getPortfolio(userId, env)
  const before = portfolio.holdings.length
  portfolio.holdings = portfolio.holdings.filter(h => h.id !== id)
  if (portfolio.holdings.length === before) return false
  await savePortfolio(userId, portfolio, env)
  return true
}

/** True when a holding with that id belonged to this user and was updated. */
export async function updateHolding(userId: string, id: string, update: Partial<PortfolioHolding>, env?: KvEnv): Promise<boolean> {
  const portfolio = await getPortfolio(userId, env)
  const index = portfolio.holdings.findIndex(h => h.id === id)
  if (index === -1) return false
  portfolio.holdings[index] = { ...portfolio.holdings[index]!, ...update }
  await savePortfolio(userId, portfolio, env)
  return true
}

// Alerts
export async function getAlerts(userId: string, env?: KvEnv): Promise<AlertCondition[]> {
  const raw = await kvFor(env).get(alertsKey(userId))
  return raw ? JSON.parse(raw) as AlertCondition[] : []
}

export async function saveAlerts(userId: string, alerts: AlertCondition[], env?: KvEnv) {
  await kvFor(env).put(alertsKey(userId), JSON.stringify(alerts))
}

/** Adds the alert, or returns null when the list is already at MAX_ALERTS (checked on the same read that is written). */
export async function addAlert(userId: string, alert: AlertCondition, env?: KvEnv): Promise<AlertCondition | null> {
  const alerts = await getAlerts(userId, env)
  if (alerts.length >= MAX_ALERTS) return null
  alerts.push(alert)
  await saveAlerts(userId, alerts, env)
  return alert
}

/** True when an alert with that id belonged to this user and was removed. */
export async function removeAlert(userId: string, id: string, env?: KvEnv): Promise<boolean> {
  const alerts = await getAlerts(userId, env)
  const filtered = alerts.filter(a => a.id !== id)
  if (filtered.length === alerts.length) return false
  await saveAlerts(userId, filtered, env)
  return true
}

/** True when an alert with that id belonged to this user and was updated. */
export async function updateAlert(userId: string, id: string, update: Partial<AlertCondition>, env?: KvEnv): Promise<boolean> {
  const alerts = await getAlerts(userId, env)
  const index = alerts.findIndex(a => a.id === id)
  if (index === -1) return false
  alerts[index] = { ...alerts[index]!, ...update }
  await saveAlerts(userId, alerts, env)
  return true
}
