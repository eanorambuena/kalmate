/**
 * After a deploy, an open tab can request JS chunks that no longer exist.
 * Reload once to pick up the new build; the session flag prevents reload loops.
 */
export default defineNuxtPlugin(() => {
  const KEY = 'kalmate-chunk-reload'
  window.addEventListener('vite:preloadError', (event) => {
    try {
      if (sessionStorage.getItem(KEY)) return
      sessionStorage.setItem(KEY, '1')
    } catch { /* storage blocked: still reload once */ }
    event.preventDefault()
    window.location.reload()
  })
  // A successful load clears the flag so a later deploy can reload again.
  window.addEventListener('load', () => setTimeout(() => {
    try { sessionStorage.removeItem(KEY) } catch {}
  }, 10_000))
})
