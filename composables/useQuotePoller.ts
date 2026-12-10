import { ref, onMounted, onUnmounted } from 'vue'
import { getAllMarketSymbols, distributeQuotes, type CategoryData } from '~/utils/quotePoller'
import type { ALL_MARKETS } from '~/utils/constants'

export function useQuotePoller(
  markets: typeof ALL_MARKETS,
  intervalMs = 60_000,
) {
  const { t } = useI18n()
  const categories = ref<CategoryData[]>([])
  const pending = ref(true)
  const error = ref<string | null>(null)
  let intervalId: ReturnType<typeof setInterval> | null = null

  async function fetchQuotes() {
    try {
      const symbols = getAllMarketSymbols(markets)
      const result = await $fetch('/api/quote', { query: { symbols: symbols.join(',') } })
      categories.value = distributeQuotes(result, markets)
      error.value = null
    } catch {
      // Raw fetch messages ('[GET] /api/quote: 502') mean nothing to users.
      error.value = t('common.quotesFailed')
    } finally {
      pending.value = false
    }
  }

  function startPolling() {
    stopPolling()
    fetchQuotes()
    intervalId = setInterval(fetchQuotes, intervalMs)
  }

  // Registered once per mount: re-registering inside startPolling() made
  // listeners multiply on every tab switch.
  function onVisibilityChange() {
    if (document.hidden) stopPolling()
    else startPolling()
  }

  function stopPolling() {
    if (intervalId !== null) {
      clearInterval(intervalId)
      intervalId = null
    }
  }

  onMounted(() => {
    startPolling()
    document.addEventListener('visibilitychange', onVisibilityChange)
  })
  onUnmounted(() => {
    stopPolling()
    document.removeEventListener('visibilitychange', onVisibilityChange)
  })

  return { categories, pending, error, refresh: fetchQuotes }
}
