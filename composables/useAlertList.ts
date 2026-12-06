import type { AlertCondition } from '~/utils/types'
import { ALERTS_KEY, browserStorage, buildAlert, newId, parseAlerts, readList, writeList } from '~/utils/privateData'

/** This browser's alerts (localStorage): create, delete and re-arm. Checking prices lives in useAlerts. */
export function useAlertList() {
  const alerts = ref<AlertCondition[]>([])

  function load() {
    alerts.value = readList(browserStorage(), ALERTS_KEY, parseAlerts)
  }

  function save(next: AlertCondition[]): boolean {
    if (!writeList(browserStorage(), ALERTS_KEY, next)) return false
    alerts.value = next
    return true
  }

  function add(input: Record<string, unknown>): AlertCondition | null {
    const alert = buildAlert(input, newId(), new Date().toISOString())
    if (!alert) return null
    return save([...alerts.value, alert]) ? alert : null
  }

  function remove(id: string): boolean {
    return save(alerts.value.filter(a => a.id !== id))
  }

  function rearm(id: string): boolean {
    return save(alerts.value.map(a => (a.id === id ? { ...a, triggered: false } : a)))
  }

  return { alerts, load, add, remove, rearm }
}
