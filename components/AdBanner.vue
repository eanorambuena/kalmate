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

if (isEditorialPage.value) {
  useHead({
    script: [
      {
        src: `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${publisherId}`,
        async: true,
        crossorigin: 'anonymous',
      },
    ],
  })
}

onMounted(() => {
  const slot = adSlot.value
  if (!slot || !isEditorialPage.value) return
  const check = () => { unfilled.value = slot.getAttribute('data-ad-status') === 'unfilled' }
  const observer = new MutationObserver(check)
  observer.observe(slot, { attributes: true, attributeFilter: ['data-ad-status'] })
  onBeforeUnmount(() => observer.disconnect())
  const w = window as unknown as { adsbygoogle?: unknown[] }
  ;(w.adsbygoogle = w.adsbygoogle || []).push({})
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
