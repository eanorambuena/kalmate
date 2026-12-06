/** Keeps the plan store in step with localStorage: once after hydration, then on every change from another tab. */
export default defineNuxtPlugin((nuxtApp) => {
  const { syncFromStorage, onStorage } = usePlan()
  nuxtApp.hook('app:mounted', () => syncFromStorage())
  window.addEventListener('storage', onStorage)
})
