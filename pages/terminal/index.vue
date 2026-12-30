<script setup lang="ts">
import { canonicalUrl } from '../../utils/seo'
import { ALL_MARKETS, DEFAULT_WATCHLIST, MAJOR_INDICES } from '../../utils/constants'
import { useQuotePoller } from '~/composables/useQuotePoller'

const canonical = canonicalUrl('/terminal')

definePageMeta({ bleed: true })
usePageSeo('terminal', { canonical })

const { categories, pending, error, refresh } = useQuotePoller(ALL_MARKETS, 60_000)
const retrying = ref(false)
async function retry() {
  retrying.value = true
  try { await refresh() } finally { retrying.value = false }
}

/** Before the first answer, one empty (skeleton) table per market so the layout already has its final shape. */
const shownCategories = computed(() => (categories.value.length
  ? categories.value
  : Object.keys(ALL_MARKETS).map(title => ({ title, items: [] as never[] })))
  // The indices are the drawing on top.
  .filter(c => c.title !== 'INDICES'))
const equities = computed(() => shownCategories.value.find(c => c.title === 'EQUITIES')!)
const otherMarkets = computed(() => shownCategories.value.filter(c => c !== equities.value))

const LEAD_INDEX = MAJOR_INDICES[0]!.symbol
const closes = useCloses([LEAD_INDEX, ...DEFAULT_WATCHLIST])
const hasCloses = computed(() => Object.keys(closes.value).length > 0)

const indicesItems = computed(() => {
  const indices = categories.value.find(c => c.title === 'INDICES')
  return indices?.items ?? []
})
</script>

<template>
  <div>
    <MarketOverview :items="indicesItems" :loading="pending" :closes="closes[LEAD_INDEX]" />
    <div class="relative -mt-6 rounded-t-[1.75rem] bg-panel px-5 pb-12 pt-5 xl:px-12 xl:pb-16 xl:pt-7">
      <div class="mx-auto max-w-[84rem]">
        <div v-if="error" role="alert" class="mb-5 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-2xl border border-down/50 px-4 py-3 text-[0.9375rem] text-ink" data-testid="market-quotes-error">
          <span>{{ categories.length ? $t('markets.staleQuotes') : $t('common.quotesFailed') }}</span>
          <button type="button" class="min-h-[2.75rem] font-bold text-accent underline underline-offset-4 disabled:opacity-50" :disabled="retrying" @click="retry">{{ $t('common.retry') }}</button>
        </div>
        <!-- Until the first quotes arrive every table renders as a skeleton with its final row height,
             so the blocks below do not jump when the data lands. -->
        <div class="grid gap-x-16 gap-y-9 xl:grid-cols-[minmax(0,1.85fr)_minmax(0,1fr)]" data-testid="market-tables">
          <MarketCategoryTable :title="equities.title" :items="equities.items" :loading="pending" :closes="hasCloses ? closes : null" />
          <div class="grid content-start gap-x-16 gap-y-8 md:grid-cols-2 xl:grid-cols-1">
            <MarketCategoryTable v-for="cat in otherMarkets" :key="cat.title" :title="cat.title" :items="cat.items" :loading="pending" />
          </div>
        </div>
        <!-- server:false data: render only on the client so SSR and hydration markup match. -->
        <div class="mt-12 grid gap-x-16 gap-y-10 xl:grid-cols-[minmax(0,1.85fr)_minmax(0,1fr)]">
          <ClientOnly>
            <NewsFeed />
            <template #fallback>
              <div class="h-40" aria-hidden="true" />
            </template>
          </ClientOnly>
          <!-- Chile-specific indicators (UF, dollar in CLP...) sit below the global markets: most visitors do not need them first. -->
          <ClientOnly>
            <ChileIndicators />
            <template #fallback>
              <div class="h-24" aria-hidden="true" />
            </template>
          </ClientOnly>
        </div>
      </div>
    </div>
  </div>
</template>
