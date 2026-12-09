<template>
  <div v-if="showAd" class="w-full px-4 py-2">
    <div class="ad-container text-center text-[#888] text-[10px]">
      <ins ref="adSlot" class="adsbygoogle block w-full" :data-ad-client="publisherId" data-ad-format="auto" data-full-width-responsive="true" />
    </div>
  </div>
</template>

<script setup lang="ts">
import { ads } from '../utils/ads'

const route = useRoute()
const publisherId = ads.googleAdSense.publisherId
const adSlot = ref<HTMLElement | null>(null)
// AdSense marks the unit with data-ad-status ("filled" | "unfilled"); an unfilled unit renders nothing.
const unfilled = ref(false)

const isEditorialPage = computed(() =>
  Boolean(ads.googleAdSense.enabled && publisherId) && !route.path.startsWith('/terminal'),
)
const showAd = computed(() => isEditorialPage.value && !unfilled.value)

const SCRIPT_ID = 'kalmate-adsense'
const INTERACTIONS = ['pointerdown', 'keydown', 'scroll', 'touchstart'] as const

/**
 * The AdSense script is not part of the first render: it is injected on the first interaction or when the
 * browser is idle, whichever comes first, so it never competes with the page's own content.
 */
function whenIdleOrInteracted(run: () => void): () => void {
  let done = false
  let idleId: number | undefined
  let timer: ReturnType<typeof setTimeout> | undefined
  const fire = () => {
    if (done) return
    done = true
    cleanup()
    run()
  }
  const cleanup = () => {
    for (const ev of INTERACTIONS) window.removeEventListener(ev, fire)
    if (idleId !== undefined && 'cancelIdleCallback' in window) window.cancelIdleCallback(idleId)
    if (timer) clearTimeout(timer)
  }
  for (const ev of INTERACTIONS) window.addEventListener(ev, fire, { once: true, passive: true })
  if ('requestIdleCallback' in window) idleId = window.requestIdleCallback(fire, { timeout: 5000 })
  else timer = setTimeout(fire, 3000)
  return () => { done = true; cleanup() }
}

function loadAdSense() {
  if (document.getElementById(SCRIPT_ID)) return
  const el = document.createElement('script')
  el.id = SCRIPT_ID
  el.async = true
  el.crossOrigin = 'anonymous'
  el.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${publisherId}`
  document.head.appendChild(el)
}

onMounted(() => {
  const slot = adSlot.value
  if (!slot || !isEditorialPage.value) return
  const check = () => { unfilled.value = slot.getAttribute('data-ad-status') === 'unfilled' }
  const observer = new MutationObserver(check)
  observer.observe(slot, { attributes: true, attributeFilter: ['data-ad-status'] })
  const cancel = whenIdleOrInteracted(() => {
    loadAdSense()
    const w = window as unknown as { adsbygoogle?: unknown[] }
    ;(w.adsbygoogle = w.adsbygoogle || []).push({})
  })
  onBeforeUnmount(() => {
    observer.disconnect()
    cancel()
  })
})
</script>

<style scoped>
.ad-container {
  min-height: 90px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(255,255,255,0.02);
  border-radius: 8px;
}
</style>
