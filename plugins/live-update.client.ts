/**
 * Keeps open tabs up to date: when a newer build is live, reload in a calm moment, without asking.
 * Calm means the tab is hidden, untouched for two minutes, or just reopened after a while, and nothing would
 * be lost: no typed text, no open dialog, no media playing, no pipeline the person has been working on.
 */
export default defineNuxtPlugin(() => {
  if (import.meta.dev) return
  const { buildId, baseURL, buildAssetsDir } = useRuntimeConfig().app
  const LATEST = `${baseURL}/${buildAssetsDir}/builds/latest.json`.replace(/\/+/g, '/')
  const KEY = 'kalmate-live-update'
  const MINUTE = 60_000
  const CALM = 2 * MINUTE
  const CHECK_EVERY = 10 * MINUTE
  const RETRY_AFTER = 30 * MINUTE

  let touchedAt = Date.now()
  let justBackUntil = 0
  let checkedAt = Date.now()
  let outdated = false
  let checking = false
  let typedPassword = false
  let usedEditor: Element | null = null
  const typed = new Set<HTMLInputElement>()

  for (const type of ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart']) {
    window.addEventListener(type, () => {
      touchedAt = Date.now()
      if (type === 'pointerdown' || type === 'keydown') usedEditor = document.querySelector('.vue-flow') ?? usedEditor
    }, { passive: true, capture: true })
  }
  window.addEventListener('input', (event) => {
    const field = event.target as HTMLInputElement
    if (field.type === 'password') typedPassword = true
    // Loose switches and selects are view settings, not something half written.
    if (field.form || !/^(checkbox|radio|range|color|select-one)$/.test(field.type)) typed.add(field)
  }, true)

  // A field counts while it is still on the page and holds something.
  const hasTyped = () => typedPassword || [...typed].some(field => field.isConnected && field.value !== '')
  const isPlaying = () => [...document.querySelectorAll<HTMLMediaElement>('audio, video')].some(media => !media.paused)
  const isCalm = () => (document.hidden || Date.now() - touchedAt > CALM || Date.now() < justBackUntil)
    && !hasTyped() && !isPlaying() && !usedEditor?.isConnected && !document.querySelector('[role="dialog"]')

  async function check(now = false) {
    if (checking || !(outdated ? isCalm() : now || Date.now() - checkedAt >= CHECK_EVERY)) return
    checking = true
    try {
      const response = await fetch(`${LATEST}?${Date.now()}`, { cache: 'no-store' })
      const { id } = await response.json()
      checkedAt = Date.now()
      outdated = Boolean(id) && id !== buildId
      if (!outdated || !isCalm()) return
      // If this build was already tried and the old one came back, wait before trying again.
      const last = JSON.parse(sessionStorage.getItem(KEY) ?? 'null')
      if (last?.id === id && Date.now() - last.at < RETRY_AFTER) return
      sessionStorage.setItem(KEY, JSON.stringify({ id, at: Date.now() }))
      window.location.reload()
    } catch { /* offline or storage blocked: keep the open version */ } finally {
      checking = false
    }
  }

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && Date.now() - touchedAt > CALM) justBackUntil = Date.now() + 4_000
    void check(!document.hidden && Date.now() - checkedAt > MINUTE)
  })
  window.addEventListener('pageshow', (event) => { if (event.persisted) void check(true) })
  window.addEventListener('online', () => void check(true))
  setInterval(check, MINUTE / 2)
})
