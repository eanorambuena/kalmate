<template>
  <section v-if="position" class="mb-12 rounded-2xl border border-line bg-raised/40 p-5" data-testid="dollar-card" aria-labelledby="dollar-heading">
    <h2 id="dollar-heading" class="text-xl font-extrabold text-ink">{{ $t('dollar.title') }}</h2>
    <div class="mt-3 grid gap-x-16 gap-y-6 lg:grid-cols-2">
      <div>
        <p class="text-base text-ink">{{ $t('dollar.dearerThan', { percent: position.dearerThan }) }}</p>
        <div class="relative mt-4 h-2 rounded-full bg-line" aria-hidden="true">
          <i class="absolute -top-1 h-4 w-1 -translate-x-1/2 rounded-sm bg-primary" :style="{ left: `${position.share * 100}%` }" />
        </div>
        <div class="mt-2 flex justify-between text-sm tabular-nums text-mute">
          <span>{{ $t('dollar.low', { value: clp(position.low) }) }}</span>
          <span>{{ $t('dollar.high', { value: clp(position.high) }) }}</span>
        </div>
        <p v-if="position.dailyMove" class="mt-4 text-base text-ink">{{ $t('dollar.dailyMove', { value: clp(position.dailyMove) }) }}</p>
        <p class="mt-4 text-base text-ink">{{ $t('dollar.inParts') }}</p>
      </div>
      <div>
        <h3 class="text-base font-bold text-ink">{{ $t('dollar.aprilTitle') }}</h3>
        <dl class="mt-2 grid grid-cols-2 gap-x-6">
          <div v-for="a in april" :key="a.year" class="flex justify-between gap-2 border-t border-line py-1.5 text-[0.9375rem]">
            <dt class="text-mute">{{ a.year }}</dt>
            <dd class="font-bold tabular-nums text-ink">{{ $t(a.change < 0 ? 'dollar.fell' : 'dollar.rose', { percent: fmtFixed(Math.abs(a.change), locale, 1) }) }}</dd>
          </div>
        </dl>
        <p class="mt-2 text-base text-ink">{{ $t('dollar.aprilNote', { cheaper: april.filter(a => a.change < 0).length, total: april.length }) }}</p>
      </div>
    </div>
    <p class="mt-4 text-sm text-mute">{{ $t('dollar.note') }}</p>
  </section>
</template>

<script setup lang="ts">
import type { HistoryData } from '../utils/types'
import { aprilChanges, dollarPosition } from '../utils/dollar'
import { fmtFixed, fmtNumber } from '../utils/format'

const props = defineProps<{ symbol: string; price: number }>()
const { locale } = useI18n()

const closes = ref<number[]>([])
const april = aprilChanges()

/** Optional card: on any error it is simply not rendered. */
onMounted(async () => {
  try {
    const data = await $fetch<HistoryData[]>('/api/history', { query: { symbol: props.symbol, range: '1y', interval: '1d' } })
    closes.value = data.map(d => d.close)
  } catch {
    closes.value = []
  }
})

const position = computed(() => dollarPosition(closes.value, props.price))
const clp = (value: number) => `CLP ${fmtNumber(value, locale.value, 0)}`
</script>
