<script setup lang="ts">
import { canonicalUrl } from '../../utils/seo'
import { ALL_MARKETS } from '../../utils/constants'
import { useQuotePoller } from '~/composables/useQuotePoller'

const canonical = canonicalUrl('/terminal')

usePageSeo('terminal', { canonical })

const { categories, pending } = useQuotePoller(ALL_MARKETS, 60_000)

const indicesItems = computed(() => {
  const indices = categories.value.find(c => c.title === 'INDICES')
  return indices?.items ?? []
})
</script>

<template>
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
