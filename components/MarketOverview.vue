<script setup lang="ts">
import { MAJOR_INDICES } from '../utils/constants'
import type { CategoryItem } from '~/utils/quotePoller'
import { fmtFixed, fmtSigned } from '~/utils/format'
const { locale } = useI18n()
const fx = (v: number | null | undefined) => fmtSigned(v, locale.value, 2)

interface IndexDisplay {
  symbol: string
  name: string
  price: number | null
  change: number | null
  changePercent: number | null
}

const props = withDefaults(defineProps<{
  items?: CategoryItem[]
  loading?: boolean
}>(), { items: () => [], loading: false })

const indices = computed<IndexDisplay[]>(() => {
  if (props.items.length > 0) {
    return props.items
  }
  return MAJOR_INDICES.map(idx => ({
    symbol: idx.symbol,
    name: idx.name,
    price: null,
    change: null,
    changePercent: null,
  }))
})
</script>

<template>
  <div class="bg-[#111] border border-[#2a2a2a] rounded-xl p-3 card-hover">
    <h2 class="text-xs text-[#ccc] mb-3 tracking-wider font-sans font-normal flex items-center gap-2">
      <span>{{ $t('markets.indicesTitle') }}</span>
      <span v-if="loading" class="inline-block w-2 h-2 rounded-full bg-[#2979ff] animate-pulse" aria-hidden="true" />
      <span v-if="loading" class="sr-only">{{ $t('common.updating') }}</span>
    </h2>
    <div v-if="loading && indices.length === 0" role="status" class="grid grid-cols-2 md:grid-cols-4 gap-3" :aria-label="$t('common.loading')">
      <div v-for="i in 4" :key="i" class="rounded-lg p-3">
        <div class="skeleton h-3 w-16 mb-2" />
        <div class="skeleton h-5 w-24 mb-1" />
        <div class="skeleton h-3 w-20" />
      </div>
    </div>
    <div v-else class="grid grid-cols-2 md:grid-cols-4 gap-3">
      <NuxtLink
        v-for="idx in indices"
        :key="idx.symbol"
        :to="`/terminal/stock/${idx.symbol}`"
        class="block rounded-lg p-3 transition-all duration-200 hover:bg-[#1a1a1a] hover:scale-[1.02] active:scale-[0.98]"
        :style="(idx.change ?? 0) >= 0 ? { '--glow': 'var(--glow-green)' } : { '--glow': 'var(--glow-red)' }"
        :aria-label="`${idx.name}: ${idx.price != null ? fmtFixed(idx.price, locale, 2) : '-'}${idx.change == null ? '' : ` ${idx.change >= 0 ? $t('markets.up') : $t('markets.down')} ${fx(idx.change)}`}`"
      >
        <div class="text-xs text-[#bbb] font-sans font-medium">{{ idx.name }}</div>
        <div class="text-lg font-mono font-bold mt-0.5 tracking-tight">
          {{ idx.price != null ? fmtFixed(idx.price, locale, 2) : "—" }}
        </div>
        <div
          class="text-xs font-mono font-medium mt-0.5"
          :class="idx.change == null ? 'text-[#888]' : idx.change >= 0 ? 'text-[#00c853]' : 'text-[#ff1744]'"
        >
          <span v-if="idx.change == null" aria-hidden="true" />
          <span v-else-if="idx.change >= 0" aria-hidden="true">▲</span>
          <span v-else aria-hidden="true">▼</span>
          {{ fx(idx.change) }} ({{ fx(idx.changePercent) }}%)
        </div>
      </NuxtLink>
    </div>
  </div>
</template>
