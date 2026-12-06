import { getAlerts, updateAlert } from './store.ts'
import { getQuote } from './yahoo.ts'

/** Checks only this account's untriggered alerts. `userId` must come from the server-side session. */
export async function checkAlerts(userId: string, env?: any) {
  const alerts = (await getAlerts(userId, env)).filter(a => !a.triggered)
  const results: { alert: any; currentPrice: number; triggered: boolean }[] = []

  for (const alert of alerts) {
    try {
      const quote = await getQuote(alert.symbol)
      const currentPrice = quote.regularMarketPrice
      const triggered = alert.type === 'above'
        ? currentPrice >= alert.targetPrice
        : currentPrice <= alert.targetPrice

      await updateAlert(userId, alert.id, {
        triggered,
        lastChecked: new Date().toISOString(),
      }, env)

      results.push({ alert, currentPrice, triggered })
    } catch (e) {
      console.warn(`Alert check failed for ${alert.symbol}:`, e)
    }
  }

  return results
}
