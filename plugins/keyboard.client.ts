export default defineNuxtPlugin(() => {
  const router = useRouter()
  const { t } = useNuxtApp().$i18n

  function handler(e: KeyboardEvent) {
    const target = e.target as HTMLElement | null
    if (target?.matches?.('input, textarea, select') || target?.isContentEditable) return
    if (e.ctrlKey || e.metaKey || e.altKey) return

    // '?' needs Shift on most layouts, so Shift is not checked.
    if (e.key === '?') {
      e.preventDefault()
      const existing = document.getElementById('kb-help-overlay')
      if (existing) {
        existing.remove()
        return
      }
      const overlay = document.createElement('div')
      overlay.id = 'kb-help-overlay'
      overlay.setAttribute('role', 'dialog')
      overlay.setAttribute('aria-modal', 'true')
      overlay.setAttribute('aria-label', t('common.shortcuts.title'))
      overlay.innerHTML = `
        <div class="fixed inset-0 z-50 flex items-center justify-center bg-deep/70">
          <div class="rounded-2xl border border-line bg-panel p-6 max-w-sm w-full mx-4">
            <div class="mb-4 font-display text-lg font-extrabold text-ink">${t('common.shortcuts.title')}</div>
            <div class="space-y-2 text-sm">
              <div class="flex justify-between"><span class="text-soft">${t('common.shortcuts.market')}</span><span class="text-accent font-mono">1</span></div>
              <div class="flex justify-between"><span class="text-soft">${t('common.shortcuts.portfolio')}</span><span class="text-accent font-mono">2</span></div>
              <div class="flex justify-between"><span class="text-soft">${t('common.shortcuts.alerts')}</span><span class="text-accent font-mono">3</span></div>
              <div class="flex justify-between"><span class="text-soft">${t('common.shortcuts.screener')}</span><span class="text-accent font-mono">4</span></div>
              <div class="flex justify-between"><span class="text-soft">${t('common.shortcuts.pipeline')}</span><span class="text-accent font-mono">5</span></div>
              <div class="flex justify-between"><span class="text-soft">${t('common.shortcuts.pricing')}</span><span class="text-accent font-mono">6</span></div>
              <div class="flex justify-between"><span class="text-soft">${t('common.shortcuts.blog')}</span><span class="text-accent font-mono">7</span></div>
              <div class="flex justify-between"><span class="text-soft">${t('common.shortcuts.search')}</span><span class="text-accent font-mono">${t('common.shortcuts.searchKeys')}</span></div>
              <div class="flex justify-between"><span class="text-soft">${t('common.shortcuts.reload')}</span><span class="text-accent font-mono">r</span></div>
              <div class="flex justify-between"><span class="text-soft">${t('common.shortcuts.help')}</span><span class="text-accent font-mono">?</span></div>
            </div>
            <div class="text-mute text-xs mt-4 text-center">${t('common.shortcuts.close')}</div>
          </div>
        </div>
      `
      overlay.addEventListener('click', (e) => {
        if (e.target === overlay.firstChild || e.target === overlay) overlay.remove()
      })
      document.body.appendChild(overlay)
      const first = overlay.querySelector('.bg-panel')
      if (first) (first as HTMLElement).focus()
      return
    }

    if (e.key === 'Escape') {
      const existing = document.getElementById('kb-help-overlay')
      if (existing) {
        existing.remove()
        return
      }
    }

    if (e.key === '1') router.push('/terminal')
    if (e.key === '2') router.push('/terminal/portfolio')
    if (e.key === '3') router.push('/terminal/alerts')
    if (e.key === '4') router.push('/terminal/screener')
    if (e.key === '5') router.push('/terminal/pipeline')
    if (e.key === '6') router.push('/terminal/pricing')
    if (e.key === '7') router.push('/blog')
    if (e.key === '/') {
      e.preventDefault()
      const input = document.querySelector<HTMLInputElement>('input[type="text"]')
      input?.focus()
    }
    if (e.key === 'g') {
      const input = document.querySelector<HTMLInputElement>('input[type="text"]')
      input?.focus()
    }
    if (e.key === 'r') {
      refreshNuxtData()
    }
  }

  if (typeof window !== 'undefined') {
    window.addEventListener('keydown', handler)
  }

  onUnmounted(() => {
    if (typeof window !== 'undefined') {
      window.removeEventListener('keydown', handler)
    }
  })
})
