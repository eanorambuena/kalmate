import type { AlertCondition } from '~/utils/types'
import { useCurrency } from '~/composables/useCurrency'
import { fetchBatchQuotes } from '~/composables/useBatchQuotes'
import { ALERTS_KEY, browserStorage, evaluateAlerts, parseAlerts, readList, writeList } from '~/utils/privateData'

/** Polls this browser's untriggered alerts against live quotes and notifies when one fires. */
export function useAlerts() {
  const { t } = useI18n()
  const { formatPrice } = useCurrency()
  const triggeredAlerts = ref<Set<string>>(new Set())
  const pollingInterval = ref<ReturnType<typeof setInterval> | null>(null)
  const isPolling = ref(false)
  const refreshKey = ref(0)

  async function checkAlerts() {
    try {
      const storage = browserStorage()
      const stored = readList<AlertCondition>(storage, ALERTS_KEY, parseAlerts)
      const symbols = stored.filter(a => !a.triggered).map(a => a.symbol)
      const quotes = symbols.length > 0 ? await fetchBatchQuotes(symbols) : {}
      const prices: Record<string, number> = {}
      for (const [symbol, q] of Object.entries(quotes)) {
        if (typeof q.regularMarketPrice === 'number') prices[symbol] = q.regularMarketPrice
      }

      const { alerts, results } = evaluateAlerts(stored, prices, new Date().toISOString())
      if (results.length > 0) writeList(storage, ALERTS_KEY, alerts)

      refreshKey.value++

      const fired = results.filter(r => r.triggered)
      if (fired.length > 0) {
        const updated = new Set(triggeredAlerts.value)
        fired.forEach(r => updated.add(r.alert.id))
        triggeredAlerts.value = updated

        if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
          fired.forEach(({ alert: a, currentPrice }) => {
            try {
              const notification = new Notification(t('alerts.notification.title'), {
                body: t('alerts.notification.body', {
                  symbol: a.symbol,
                  op: a.type === 'above' ? '>' : '<',
                  target: formatPrice(a.targetPrice),
                  price: formatPrice(currentPrice),
                }),
              })
              setTimeout(() => notification.close(), 5000)
            } catch {
              // Notifications not supported
            }
          })
        }
      }

      return { checked: results.length, triggered: fired.length, results }
    } catch (e) {
      console.error(e)
      return null
    }
  }

  function startPolling(intervalMs = 60000) {
    if (pollingInterval.value) return
    isPolling.value = true
    checkAlerts()
    pollingInterval.value = setInterval(checkAlerts, intervalMs)
  }

  function stopPolling() {
    if (pollingInterval.value) {
      clearInterval(pollingInterval.value)
      pollingInterval.value = null
    }
    isPolling.value = false
  }

  onUnmounted(() => {
    stopPolling()
  })

  return {
    triggeredAlerts,
    isPolling,
    refreshKey,
    checkAlerts,
    startPolling,
    stopPolling,
  }
}
