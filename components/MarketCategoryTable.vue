<script setup lang="ts">
import { useCurrency } from '~/composables/useCurrency'
import { fmtFixed } from '~/utils/format'
import { tremorOf, type TremorLevel } from '~/utils/tremor'
import { localTrendFilter } from '~/utils/kalman'
const { formatPrice } = useCurrency()
const instrumentName = useInstrumentName()
const { locale } = useI18n()

import type { CategoryItem } from '~/utils/quotePoller'

const props = defineProps<{
  title: string
  items: CategoryItem[]
  loading: boolean
  /** Daily closes per symbol. Adds the last month as a mountain and how unusual today is. */
  closes?: Record<string, number[]> | null
}>()

// Index levels are points, bond quotes are yields and FX quotes are rates:
// none of them is an amount in the user's currency, so they keep fixed decimals.
const fixedDigits = computed<number | null>(() => {
  if (props.title === 'FOREX') return 4
  if (props.title === 'INDICES' || props.title === 'BONDS') return 2
  return null
})

/** While loading a missing value is pending ("..."); after that it is simply unavailable. */
const missing = computed(() => (props.loading ? '...' : '-'))

function priceText(price: number | null | undefined, currency?: string | null): string {
  if (typeof price !== 'number') return missing.value
  const digits = fixedDigits.value
  if (digits === null) return formatPrice(price, currency)
  return fmtFixed(price, locale.value, digits) + (props.title === 'BONDS' ? '%' : '')
}

const SHOWN_DAYS = 22

interface Mini { prices: number[]; trend: number[]; level: TremorLevel | null }

/** The last month of each symbol, with a trend filtered over the longer history. */
const minis = computed(() => {
  const out: Record<string, Mini> = {}
  for (const item of props.items) {
    const closes = props.closes?.[item.symbol]
    if (!closes || closes.length < 10) continue
    out[item.symbol] = {
      prices: closes.slice(-SHOWN_DAYS),
      trend: localTrendFilter(closes).smoothed.slice(-SHOWN_DAYS),
      level: tremorOf(closes, item.changePercent)?.level ?? null,
    }
  }
  return out
})
</script>

<template>
  <section>
    <h2 class="flex items-center gap-2 pb-2 text-xl font-extrabold text-ink">
      <span>{{ $t(`markets.${title}`) }}</span>
      <span v-if="loading" class="h-2 w-2 animate-pulse rounded-full bg-accent" aria-hidden="true" />
      <span v-if="loading" class="sr-only">{{ $t('common.updating') }}</span>
    </h2>
    <div v-if="loading && items.length === 0" role="status" :aria-label="$t('common.loading')">
      <div v-for="i in closes === undefined ? 4 : 9" :key="i" class="flex h-[3.25rem] items-center justify-between gap-6 border-t border-line">
        <div class="skeleton h-4 w-28" />
        <div class="skeleton h-4 w-24" />
      </div>
    </div>
    <table v-else class="w-full text-ink" :aria-label="$t('markets.quotesAria', { title: $t(`markets.${title}`) })">
      <thead :class="closes === undefined ? 'sr-only' : 'sr-only sm:not-sr-only'">
        <tr class="text-sm text-mute">
          <th scope="col" class="pb-2 pr-4 text-left font-medium">{{ $t('table.symbol') }}</th>
          <template v-if="closes !== undefined">
            <th scope="col" class="hidden pb-2 pr-4 text-left font-medium sm:table-cell">{{ $t('table.name') }}</th>
            <th scope="col" class="pb-2 pr-4 text-left font-medium">{{ $t('table.lastMonth') }}</th>
          </template>
          <th scope="col" class="pb-2 pr-4 text-right font-medium">{{ $t('table.price') }}</th>
          <th v-if="closes !== undefined" scope="col" class="hidden pb-2 pr-4 text-right font-medium sm:table-cell">{{ $t('table.today') }}</th>
          <th scope="col" class="pb-2 text-right font-medium">{{ $t('table.changePct') }}</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="item in items" :key="item.symbol" class="group relative h-[3.25rem] border-t border-line hover:bg-raised/60">
          <th scope="row" class="pr-4 text-left font-normal">
            <NuxtLink
              :to="`/terminal/stock/${item.symbol}`"
              class="font-bold after:absolute after:inset-0 after:content-[''] group-hover:underline"
              :class="closes === undefined ? 'text-base' : 'text-[1.0625rem]'"
              :aria-label="`${item.symbol} - ${instrumentName(item.symbol, item.name)}`"
            >{{ closes === undefined ? instrumentName(item.symbol, item.name) : item.symbol }}</NuxtLink>
            <span v-if="closes !== undefined" class="block max-w-[7.5rem] truncate text-[0.8125rem] leading-tight text-mute sm:hidden">{{ instrumentName(item.symbol, item.name) }}</span>
          </th>
          <template v-if="closes !== undefined">
            <td class="hidden max-w-[11rem] truncate pr-4 text-[0.9375rem] text-soft sm:table-cell">{{ instrumentName(item.symbol, item.name) }}</td>
            <td class="w-20 pr-4 sm:w-[28%]">
              <MountainChart v-if="minis[item.symbol]" class="h-9 overflow-hidden rounded-lg bg-raised" :prices="minis[item.symbol]!.prices" :trend="minis[item.symbol]!.trend" mini />
              <div v-else-if="!closes" class="skeleton h-9" />
            </td>
          </template>
          <td class="text-right text-base font-semibold tabular-nums" :class="closes === undefined ? 'pr-4' : 'sm:pr-4'">
            <span class="block">{{ priceText(item.price, item.currency) }}</span>
            <span v-if="closes !== undefined" class="flex justify-end gap-1.5 text-[0.8125rem] font-normal leading-tight sm:hidden">
              <span v-if="minis[item.symbol]?.level" class="text-mute">{{ $t(`tremor.level.${minis[item.symbol]!.level}`) }}</span>
              <ChangeText :value="item.changePercent" :missing="missing" />
            </span>
          </td>
          <td v-if="closes !== undefined" class="hidden pr-4 text-right text-[0.9375rem] text-soft sm:table-cell">{{ minis[item.symbol]?.level ? $t(`tremor.level.${minis[item.symbol]!.level}`) : '' }}</td>
          <td class="w-[6.5rem] text-right text-[0.9375rem]" :class="closes === undefined ? '' : 'hidden sm:table-cell'"><ChangeText :value="item.changePercent" :missing="missing" /></td>
        </tr>
      </tbody>
    </table>
  </section>
</template>
