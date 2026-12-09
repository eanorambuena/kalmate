<script setup lang="ts">
import { useCurrency } from '~/composables/useCurrency'
import { fmtFixed, fmtSigned } from '~/utils/format'
const { formatPrice, formatChange, formatChangePercent } = useCurrency()
const instrumentName = useInstrumentName()
const { locale } = useI18n()

import type { CategoryItem } from '~/utils/quotePoller'

const props = defineProps<{
  title: string
  items: CategoryItem[]
  loading: boolean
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

function priceText(price: number | null | undefined): string {
  if (typeof price !== 'number') return missing.value
  const digits = fixedDigits.value
  if (digits === null) return formatPrice(price)
  return fmtFixed(price, locale.value, digits) + (props.title === 'BONDS' ? '%' : '')
}

function changeText(change: number | null | undefined): string {
  if (typeof change !== 'number') return missing.value
  const digits = fixedDigits.value
  return digits === null ? formatChange(change) : fmtSigned(change, locale.value, digits)
}

function percentText(pct: number | null | undefined): string {
  return typeof pct === 'number' ? formatChangePercent(pct) : missing.value
}
</script>

<template>
  <div>
    <div class="text-xs text-[#ccc] mb-2 tracking-wider font-sans flex items-center gap-2" :aria-label="$t('markets.dataAria', { title: $t(`markets.${title}`) })">
      <span>{{ $t(`markets.${title}`) }}</span>
      <span v-if="loading" class="inline-block w-2 h-2 rounded-full bg-[#2979ff] animate-pulse" :aria-label="$t('common.updating')" />
    </div>
    <div v-if="loading && items.length === 0" class="bg-[#111] border border-[#2a2a2a] rounded-xl overflow-hidden" :aria-label="$t('common.loading')">
      <div class="p-3 space-y-2">
        <div v-for="i in 4" :key="i" class="flex items-center gap-3">
          <div class="skeleton h-4 w-16" />
          <div class="skeleton h-4 flex-1 hidden sm:block" />
          <div class="skeleton h-4 w-20 ml-auto" />
          <div class="skeleton h-4 w-20" />
          <div class="skeleton h-4 w-16 hidden sm:block" />
        </div>
      </div>
    </div>
    <div v-else class="bg-[#111] border border-[#2a2a2a] rounded-xl overflow-hidden card-hover">
      <table class="w-full text-sm" :aria-label="$t('markets.quotesAria', { title: $t(`markets.${title}`) })" role="table">
        <thead>
          <tr class="border-b border-[#2a2a2a] text-[#ccc] text-xs">
            <th scope="col" class="text-left px-3 py-2.5 font-sans">{{ $t('table.symbol') }}</th>
            <th scope="col" class="text-left px-3 py-2.5 font-sans hidden sm:table-cell">{{ $t('table.name') }}</th>
            <th scope="col" class="text-right px-3 py-2.5 font-sans">{{ $t('table.price') }}</th>
            <th scope="col" class="text-right px-3 py-2.5 font-sans">{{ $t('table.change') }}</th>
            <th scope="col" class="text-right px-3 py-2.5 font-sans hidden sm:table-cell">{{ $t('table.changePct') }}</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="(item, i) in items"
            :key="item.symbol"
            class="border-b border-[#1a1a1a] hover:bg-[#1a1a1a] transition-colors duration-150"
            :style="{ animationDelay: `${i * 30}ms` }"
          >
            <td class="px-3 py-2.5">
              <NuxtLink
                :to="`/terminal/stock/${item.symbol}`"
                class="text-[#00c853] font-mono font-bold hover:underline hover:text-[#00e060] transition-colors"
                :aria-label="`${item.symbol} - ${instrumentName(item.symbol, item.name)}`"
              >
                {{ item.symbol }}
              </NuxtLink>
            </td>
            <td class="px-3 py-2.5 text-[#bbb] text-xs hidden sm:table-cell font-sans truncate max-w-[160px]">{{ instrumentName(item.symbol, item.name) }}</td>
            <td class="px-3 py-2.5 text-right font-mono font-medium" :aria-label="$t('screener.opt.price')">
              {{ priceText(item.price) }}
            </td>
            <td
              class="px-3 py-2.5 text-right font-mono font-medium"
              :class="typeof item.change !== 'number' ? 'text-[#888]' : item.change >= 0 ? 'text-[#00c853]' : 'text-[#ff1744]'"
              :aria-label="$t('markets.changeAria', { v: changeText(item.change) })"
            >
              <span :class="{ 'animate-count-up': typeof item.change === 'number' }">{{ changeText(item.change) }}</span>
            </td>
            <td
              class="px-3 py-2.5 text-right font-mono font-medium hidden sm:table-cell"
              :class="typeof item.changePercent !== 'number' ? 'text-[#888]' : item.changePercent >= 0 ? 'text-[#00c853]' : 'text-[#ff1744]'"
              :aria-label="$t('markets.pctAria', { v: percentText(item.changePercent) })"
            >
              {{ percentText(item.changePercent) }}
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>
