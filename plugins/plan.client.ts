/**
 * The plan used to be kept in localStorage and in a `kalmate-plan` cookie that the client wrote, and a
 * client could set it to Pro. Neither is read any more: the plan comes from the server account only.
 * This removes the old copies once, on load, so no stale claim lingers in the browser.
 */
export default defineNuxtPlugin(() => {
  try {
    window.localStorage.removeItem('kalmate-plan')
  } catch {
    // Storage can be blocked (private mode, disabled site data). Nothing to clean then.
  }
  try {
    const secure = location.protocol === 'https:' ? '; Secure' : ''
    document.cookie = `kalmate-plan=; Path=/; Max-Age=0; SameSite=Lax${secure}`
  } catch {
    // Cookies can be unavailable; the server ignores this cookie either way.
  }
})
