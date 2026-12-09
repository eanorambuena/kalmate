<script setup lang="ts">
import { canonicalUrl } from '../../utils/seo'
import { ALL_MARKETS } from '../../utils/constants'
import { useQuotePoller } from '~/composables/useQuotePoller'

const canonical = canonicalUrl('/terminal')

usePageSeo('terminal', { canonical })

const { categories, pending, error, refresh } = useQuotePoller(ALL_MARKETS, 60_000)
const retrying = ref(false)
async function retry() {
  retrying.value = true
  try { await refresh() } finally { retrying.value = false }
}

const indicesItems = computed(() => {
  const indices = categories.value.find(c => c.title === 'INDICES')
  return indices?.items ?? []
})
</script>

<template>
  <h1 class="sr-only">{{ $t('markets.pageTitle') }}</h1>
  <div v-if="error" role="alert" class="mb-4 bg-[#1a1111] border border-[#ff1744]/40 rounded-xl p-3 text-xs text-[#ddd] flex flex-wrap items-center gap-2" data-testid="market-quotes-error">
    <span>{{ categories.length ? $t('markets.staleQuotes') : $t('common.quotesFailed') }}</span>
    <button type="button" class="underline text-[#2979ff] hover:text-white disabled:opacity-50" :disabled="retrying" @click="retry">{{ $t('common.retry') }}</button>
  </div>
  <div class="mb-6">
    <MarketOverview :items="indicesItems" :loading="pending" />
  </div>
  <div class="mb-4">
    <!-- server:false data: render only on the client so SSR and hydration markup match. -->
    <ClientOnly>
      <ChileIndicators />
      <template #fallback>
        <div class="h-24" aria-hidden="true" />
      </template>
    </ClientOnly>
  </div>
  <div class="grid grid-cols-1 xl:grid-cols-2 gap-4">
    <div v-for="cat in categories" :key="cat.title">
      <MarketCategoryTable :title="cat.title" :items="cat.items" :loading="pending" />
    </div>
  </div>
  <div class="mt-4">
    <ClientOnly>
      <NewsFeed />
      <template #fallback>
        <div class="h-40" aria-hidden="true" />
      </template>
    </ClientOnly>
  </div>
</template>
