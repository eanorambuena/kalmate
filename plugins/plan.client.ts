/**
 * Keeps the plan store in step with the cookie and localStorage: once after hydration, then on every
 * change from another tab. It waits for onNuxtReady (hydration finished): changing the plan during
 * hydration (app:mounted) left the server markup in place and logged hydration mismatches.
 */
export default defineNuxtPlugin(() => {
  const { syncFromStorage, onStorage } = usePlan()
  onNuxtReady(() => syncFromStorage())
  window.addEventListener('storage', onStorage)
})
