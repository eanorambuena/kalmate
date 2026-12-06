import type { AlertCondition } from '~/utils/types'
import { ALERTS_KEY, browserStorage, buildAlert, newId, parseAlerts, readList, writeList } from '~/utils/privateData'

/** This browser's alerts (localStorage): create, delete and re-arm. Checking prices lives in useAlerts. */
export function useAlertList() {
  const alerts = ref<AlertCondition[]>([])

  function load() {
    alerts.value = readList(browserStorage(), ALERTS_KEY, parseAlerts)
  }

  /** Applies a change to the stored list, re-reading storage first so other tabs' writes survive. */
  function update(transform: (list: AlertCondition[]) => AlertCondition[]): boolean {
    const storage = browserStorage()
    const next = transform(readList(storage, ALERTS_KEY, parseAlerts))
    if (!writeList(storage, ALERTS_KEY, next)) return false
    alerts.value = next
    return true
  }

  function add(input: Record<string, unknown>): AlertCondition | null {
    const alert = buildAlert(input, newId(), new Date().toISOString())
    if (!alert) return null
    return update(list => [...list, alert]) ? alert : null
  }

  function remove(id: string): boolean {
    return update(list => list.filter(a => a.id !== id))
  }

  function rearm(id: string): boolean {
    return update(list => list.map(a => (a.id === id ? { ...a, triggered: false } : a)))
  }

  return { alerts, load, add, remove, rearm }
}
