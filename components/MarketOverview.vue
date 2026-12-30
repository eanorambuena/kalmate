<script setup lang="ts">
import { MAJOR_INDICES } from '../utils/constants'
import type { CategoryItem } from '~/utils/quotePoller'
import { fmtFixed, fmtSigned } from '~/utils/format'
import { tremorOf } from '~/utils/tremor'
import { localTrendFilter } from '~/utils/kalman'

const { t, locale } = useI18n()

const props = withDefaults(defineProps<{
  items?: CategoryItem[]
  loading?: boolean
  /** Daily closes of the first index, oldest first. */
  closes?: number[]
}>(), { items: () => [], loading: false, closes: () => [] })

/** About six weeks: enough to see a trend without hiding single days. */
const SHOWN_DAYS = 32
const FLAT = Array.from({ length: 8 }, () => 1)

const indices = computed<CategoryItem[]>(() => props.items.length
  ? props.items
  : MAJOR_INDICES.map(idx => ({ ...idx, price: null, change: null, changePercent: null })))
const lead = computed(() => indices.value[0]!)
const others = computed(() => indices.value.slice(1))

const tremor = computed(() => tremorOf(props.closes, lead.value.changePercent))
// The filter runs over the whole history so the trend is already settled where the drawing starts.
const trend = computed(() => localTrendFilter(props.closes).smoothed)
const title = computed(() => (tremor.value ? t(`markets.today.${tremor.value.level}`) : t('markets.pageTitle')))

const level = (v: number | null | undefined) => fmtFixed(v, locale.value, 2)
const percent = (v: number | null | undefined) => `${fmtSigned(v, locale.value, 2)}%`
const aria = (idx: CategoryItem) => `${idx.name}: ${idx.price == null ? '-' : level(idx.price)}${idx.changePercent == null ? '' : ` ${t(idx.changePercent >= 0 ? 'markets.up' : 'markets.down')} ${percent(idx.changePercent)}`}`
</script>

<template>
  <section class="paper relative" data-testid="market-overview">
    <div class="mx-auto flex max-w-[90rem] flex-col gap-2.5 px-5 pt-1 xl:flex-row xl:items-end xl:justify-between xl:px-12 xl:pt-3">
      <div class="min-w-0">
        <h1 class="text-[1.75rem] font-extrabold leading-tight text-ink sm:text-4xl xl:text-5xl">{{ title }}</h1>
        <NuxtLink :to="`/terminal/stock/${lead.symbol}`" class="mt-2 flex items-end justify-between gap-4 rounded-xl text-ink xl:mt-3 xl:items-baseline xl:justify-start" :aria-label="aria(lead)">
          <span class="flex flex-col xl:flex-row xl:items-baseline xl:gap-3">
            <span class="text-[0.9375rem] font-semibold text-mute xl:text-base">{{ lead.name }}</span>
            <span class="font-display text-[2rem] font-extrabold leading-none tracking-[-0.02em] tabular-nums xl:text-4xl">{{ level(lead.price) }}</span>
          </span>
          <span class="flex flex-col items-end xl:flex-row xl:items-baseline xl:gap-3">
            <ChangeText class="text-lg" :value="lead.changePercent" />
            <span v-if="tremor" class="text-sm text-mute">{{ $t('tremor.timesUsual', { times: fmtFixed(tremor.ratio, locale, 1) }) }}</span>
          </span>
        </NuxtLink>
      </div>
      <ul class="hidden gap-10 xl:flex">
        <li v-for="idx in others" :key="idx.symbol">
          <NuxtLink :to="`/terminal/stock/${idx.symbol}`" class="block rounded-xl text-ink" :aria-label="aria(idx)">
            <span class="block text-sm text-mute">{{ idx.name }}</span>
            <span class="block font-display text-2xl font-extrabold leading-tight tabular-nums">{{ level(idx.price) }}</span>
            <ChangeText class="text-sm" :value="idx.changePercent" />
          </NuxtLink>
        </li>
      </ul>
    </div>

    <!-- Flat ground until the history arrives. -->
    <MountainChart
      class="h-44 xl:h-64"
      :class="closes.length ? '' : 'opacity-60'"
      :prices="closes.length ? closes.slice(-SHOWN_DAYS) : FLAT"
      :trend="closes.length ? trend.slice(-SHOWN_DAYS) : FLAT"
      :label="closes.length ? $t('markets.mountainAria', { name: lead.name }) : ''"
      :ground="0.68"
      :top="closes.length ? 0.1 : 0.45"
      :base="0.14"
    />

    <div class="bg-earth px-5 pb-10 pt-2 text-cream xl:pb-6 xl:pt-0">
      <ul class="grid grid-cols-3 gap-3 xl:hidden">
        <li v-for="idx in others" :key="idx.symbol">
          <NuxtLink :to="`/terminal/stock/${idx.symbol}`" class="block rounded-xl" :aria-label="aria(idx)">
            <span class="block text-[0.8125rem] text-dust">{{ idx.name }}</span>
            <span class="block font-display text-base font-extrabold leading-tight tabular-nums sm:text-xl">{{ level(idx.price) }}</span>
            <ChangeText class="text-[0.8125rem]" :value="idx.changePercent" earth />
          </NuxtLink>
        </li>
      </ul>
    </div>
  </section>
</template>
