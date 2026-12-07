// Reports an upgrade-funnel step to the server (aggregate daily counts, nothing about the visitor).
// Fire and forget: a failure is ignored and never shown.
import type { ClientStep } from '../utils/metrics/funnel.ts'

export function trackStep(step: ClientStep): void {
  if (typeof window === 'undefined') return
  try {
    const body = JSON.stringify({ step })
    const sent = typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function'
      && navigator.sendBeacon('/api/metrics/event', new Blob([body], { type: 'application/json' }))
    if (!sent) void $fetch('/api/metrics/event', { method: 'POST', body: { step } }).catch(() => {})
  } catch {
    // Metrics must never break the page.
  }
}
