<script setup lang="ts">
const { t, locale } = useI18n()
import type { PortfolioHolding, QuoteData } from '../utils/types'
import { fmtNumber } from '~/utils/format'
import { localTrendFilter } from '~/utils/kalman'
import { portfolioHistory, portfolioTotals, type CurrencyTotal } from '~/utils/portfolio'
import { tremorOf } from '~/utils/tremor'
import { X } from '@lucide/vue'
import { useToast } from '../composables/useToast'
import { useCurrency } from '~/composables/useCurrency'

const { add: addToast } = useToast()
const { formatPrice, formatChange, formatSignedPrice } = useCurrency()

const holdings = ref<PortfolioHolding[]>([])
const quotes = ref<Record<string, QuoteData>>({})
const newSymbol = ref('')
const newShares = ref('')
const newAvgPrice = ref('')
const loading = ref(true)
const loadFailed = ref(false)

async function fetchPortfolio() {
  try {
    const data = await $fetch('/api/portfolio')
    holdings.value = (data as any).holdings ?? []
    loadFailed.value = false
  } catch (e) {
    console.error(e)
    loadFailed.value = true
  } finally { loading.value = false }
}

async function fetchQuotes() {
  if (holdings.value.length === 0) return
  try {
    const symbols = holdings.value.map(h => h.symbol).join(',')
    const data = await $fetch('/api/quote', { query: { symbols } })
    const map: Record<string, QuoteData> = {}
    const arr = Array.isArray(data) ? data : [data]
    arr.forEach((q: any) => { map[q.symbol] = q })
    quotes.value = map
  } catch (e) { console.error(e) }
}

async function addHolding() {
  if (!newSymbol.value || !newShares.value || !newAvgPrice.value) {
    addToast(t('portfolio.fill'), 'error')
    return
  }
  try {
    await $fetch('/api/portfolio', {
      method: 'POST',
      body: {
        symbol: newSymbol.value.toUpperCase(),
        shares: Number(newShares.value),
        avgPrice: Number(newAvgPrice.value),
      },
    })
    const symbol = newSymbol.value.toUpperCase()
    newSymbol.value = ''
    newShares.value = ''
    newAvgPrice.value = ''
    await fetchPortfolio()
    await fetchQuotes()
    addToast(t('portfolio.added', { symbol }), 'success')
  } catch (e) {
    addToast(t('portfolio.addFail'), 'error')
    console.error(e)
  }
}

/** Quote currency of a holding; its average price is assumed to be entered in that same currency. */
function currencyOf(symbol: string): string | null {
  return quotes.value[symbol]?.currency ?? null
}

const summaries = computed(() => portfolioTotals(holdings.value, quotes.value))

const deletingId = ref<string | null>(null)

function confirmDelete(id: string) {
  deletingId.value = id
}

function cancelDelete() {
  deletingId.value = null
}

async function deleteHolding(id: string) {
  try {
    await $fetch(`/api/portfolio/${id}`, { method: 'DELETE' })
    deletingId.value = null
    await fetchPortfolio()
    await fetchQuotes()
    addToast(t('portfolio.deleted'), 'success')
  } catch (e) {
    addToast(t('common.deleteFail'), 'error')
    console.error(e)
  }
}

function calcPnL(h: PortfolioHolding) {
  const quote = quotes.value[h.symbol]
  if (!quote) return null
  const currentValue = h.shares * quote.regularMarketPrice
  const costBasis = h.shares * h.avgPrice
  const pnl = currentValue - costBasis
  const pnlPercent = costBasis > 0 ? ((currentValue - costBasis) / costBasis) * 100 : 0
  return { pnl, pnlPercent, currentValue }
}

onMounted(() => {
  fetchPortfolio()
})

watch(holdings, () => { fetchQuotes() }, { deep: true })

/** Prefills the form with a sample position so a new user sees what each field means. Nothing is saved until Add. */
function fillExample() {
  newSymbol.value = 'AAPL'
  newShares.value = '10'
  newAvgPrice.value = '150'
  if (import.meta.client) document.getElementById('pos-symbol')?.focus()
}

// ---- Hero: the total as a mountain ----

const symbols = computed(() => holdings.value.map(h => h.symbol))
const closes = useCloses(symbols)
/** The currency that holds the most value leads; the others follow as lines below it. */
const main = computed(() => [...summaries.value].sort((a, b) => b.totalValue - a.totalValue)[0] ?? null)
const others = computed(() => summaries.value.filter(s => s !== main.value))
const worth = computed(() => (main.value ? portfolioHistory(holdings.value, quotes.value, closes.value, main.value.currency) : null))
const tremor = computed(() => tremorOf(worth.value))
const todayChange = computed(() => (worth.value ? worth.value[worth.value.length - 1]! - worth.value[worth.value.length - 2]! : 0))
const minis = computed(() => Object.fromEntries(Object.entries(closes.value).map(([symbol, list]) => [symbol, { prices: list.slice(-22), trend: localTrendFilter(list).smoothed.slice(-22) }])))

const amount = (sum: CurrencyTotal) => t(sum.pnl >= 0 ? 'portfolio.gain' : 'portfolio.loss', { value: formatPrice(Math.abs(sum.pnl), sum.currency) })
</script>

<template>
  <div class="bg-earth">
    <div class="paper">
      <section class="mx-auto max-w-[90rem] px-5 pb-4 pt-1 xl:px-12 xl:pt-4" :aria-label="$t('portfolio.summary')" aria-live="polite">
        <h1 class="text-2xl font-extrabold tracking-[-0.02em] text-ink xl:text-[1.75rem]">{{ $t('portfolio.title') }}</h1>
        <div v-if="loading" role="status" :aria-label="$t('common.loading')" class="mt-2 space-y-2">
          <div class="skeleton h-11 w-64 max-w-full xl:h-16 xl:w-96" />
          <div class="skeleton h-5 w-40" />
        </div>
        <div v-else-if="loadFailed" role="alert" class="mt-2 text-base text-soft" data-testid="portfolio-load-error">
          {{ $t('portfolio.loadFailed') }}
          <button type="button" class="min-h-[2.75rem] font-bold text-accent underline underline-offset-4" @click="loading = true; fetchPortfolio()">{{ $t('common.retry') }}</button>
        </div>
        <template v-else-if="main">
          <p class="mt-1 flex flex-wrap items-baseline gap-x-3">
            <strong class="text-[2.375rem] font-extrabold leading-none tracking-[-0.03em] tabular-nums text-ink sm:text-6xl xl:text-7xl" data-testid="portfolio-total"><span class="sr-only">{{ $t('portfolio.total') }}: </span>{{ formatPrice(main.totalValue, main.currency) }}</strong>
            <ChangeText class="text-lg xl:text-2xl" :value="main.pnlPercent" />
          </p>
          <p class="mt-1 text-base text-soft xl:text-lg">{{ amount(main) }}</p>
          <p v-for="sum in others" :key="sum.currency ?? ''" class="mt-1 text-base text-ink">
            <strong class="tabular-nums">{{ formatPrice(sum.totalValue, sum.currency) }}</strong>
            <span class="text-soft"> {{ sum.currency ? $t('portfolio.inCurrency', { currency: sum.currency }) : $t('portfolio.unknownCurrency') }}. {{ amount(sum) }}.</span>
          </p>
        </template>
        <p v-else class="mt-1 max-w-[46ch] text-base text-soft xl:text-lg">{{ $t(holdings.length ? 'common.loading' : 'portfolio.heroIntro') }}</p>
      </section>
      <MountainChart v-if="worth" class="h-52 sm:h-64 xl:h-80" :prices="worth" :label="$t('portfolio.historyAria')" :ground="0.76" :top="0.06" :base="0.16" />
    </div>
    <div v-if="worth && tremor" class="mx-auto max-w-[90rem] px-5 pb-10 pt-2 text-cream xl:px-12">
      <p class="text-base xl:text-lg">{{ $t('portfolio.today', { value: formatSignedPrice(todayChange, main?.currency), tremor: $t(`tremor.phrase.${tremor.level}`) }) }}</p>
      <p class="mt-0.5 text-[0.8125rem] text-dust">{{ $t('portfolio.historyNote') }}</p>
    </div>

    <div class="relative rounded-t-[1.75rem] bg-panel px-5 pb-12 pt-6 xl:px-12 xl:pb-16 xl:pt-8" :class="worth ? '-mt-6' : 'min-h-[60dvh]'">
      <div class="mx-auto grid max-w-[84rem] gap-x-16 gap-y-10 xl:grid-cols-[1fr_24rem]">
        <section v-if="loading || holdings.length" aria-labelledby="positions-label" class="min-w-0">
          <h2 id="positions-label" class="pb-2 text-xl font-extrabold text-ink">{{ $t('portfolio.positions') }}</h2>
          <div v-if="loading" role="status" :aria-label="$t('common.loading')">
            <div v-for="i in 3" :key="i" class="flex h-16 items-center justify-between gap-6 border-t border-line"><div class="skeleton h-5 w-28" /><div class="skeleton h-5 w-24" /></div>
          </div>
          <table v-else class="w-full text-ink">
            <thead class="sr-only sm:not-sr-only">
              <tr class="text-sm text-mute">
                <th scope="col" class="pb-2 pr-4 text-left font-medium">{{ $t('table.symbol') }}</th>
                <th scope="col" class="pb-2 pr-4 text-left font-medium">{{ $t('table.lastMonth') }}</th>
                <th scope="col" class="hidden pb-2 pr-4 text-right font-medium sm:table-cell">{{ $t('portfolio.avg') }}</th>
                <th scope="col" class="hidden pb-2 pr-4 text-right font-medium sm:table-cell">{{ $t('portfolio.current') }}</th>
                <th scope="col" class="hidden pb-2 pr-4 text-right font-medium sm:table-cell">{{ $t('portfolio.pnl') }}</th>
                <th scope="col" class="pb-2 text-right font-medium">{{ $t('portfolio.value') }}</th>
                <th scope="col" class="pb-2"><span class="sr-only">{{ $t('portfolio.actions') }}</span></th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="h in holdings" :key="h.id" class="h-16 border-t border-line">
                <th scope="row" class="pr-3 text-left font-normal">
                  <NuxtLink :to="`/terminal/stock/${h.symbol}`" class="text-[1.0625rem] font-bold underline-offset-4 hover:underline">{{ h.symbol }}</NuxtLink>
                  <span class="block text-[0.8125rem] leading-tight tabular-nums text-mute"><span class="sm:hidden">{{ $t('portfolio.bought', { shares: fmtNumber(h.shares, locale, 0, 6), price: formatPrice(h.avgPrice, currencyOf(h.symbol)) }) }}</span><span class="hidden sm:inline">{{ $t('portfolio.sharesCount', { n: fmtNumber(h.shares, locale, 0, 6) }, h.shares) }}</span></span>
                </th>
                <td class="w-16 pr-3 sm:w-[24%] sm:pr-4"><MountainChart v-if="minis[h.symbol]" class="h-9 overflow-hidden rounded-lg bg-raised" :prices="minis[h.symbol]!.prices" :trend="minis[h.symbol]!.trend" mini /></td>
                <td class="hidden pr-4 text-right text-[0.9375rem] tabular-nums text-soft sm:table-cell">{{ formatPrice(h.avgPrice, currencyOf(h.symbol)) }}</td>
                <td class="hidden pr-4 text-right text-[0.9375rem] tabular-nums text-soft sm:table-cell">{{ quotes[h.symbol] ? formatPrice(quotes[h.symbol]!.regularMarketPrice, currencyOf(h.symbol)) : '...' }}</td>
                <td class="hidden pr-4 text-right text-[0.9375rem] sm:table-cell">
                  <template v-if="calcPnL(h)"><ChangeText :value="calcPnL(h)!.pnlPercent" /><span class="block text-[0.8125rem] leading-tight tabular-nums text-mute">{{ formatChange(calcPnL(h)!.pnl, currencyOf(h.symbol)) }}</span></template>
                </td>
                <td class="text-right tabular-nums">
                  <template v-if="calcPnL(h)">
                    <span class="text-base font-bold">{{ formatPrice(calcPnL(h)!.currentValue, currencyOf(h.symbol)) }}</span>
                    <span class="block text-[0.8125rem] leading-tight sm:hidden"><ChangeText :value="calcPnL(h)!.pnlPercent" /></span>
                  </template>
                  <template v-else>...</template>
                </td>
                <td class="w-11 pl-1 text-right">
                  <button v-if="deletingId !== h.id" type="button" class="icon-btn ml-auto text-mute hover:text-down" :title="$t('common.delete')" :aria-label="$t('portfolio.deleteOne', { symbol: h.symbol })" @click="confirmDelete(h.id)"><X class="h-5 w-5" aria-hidden="true" /></button>
                  <span v-else class="flex flex-col items-end">
                    <button type="button" class="min-h-[2rem] px-1 text-[0.9375rem] font-bold text-down" :aria-label="$t('portfolio.confirmDelete', { symbol: h.symbol })" @click="deleteHolding(h.id)">{{ $t('common.del') }}</button>
                    <button type="button" class="min-h-[2rem] px-1 text-[0.9375rem] font-semibold text-soft" @click="cancelDelete">{{ $t('common.cancel') }}</button>
                  </span>
                </td>
              </tr>
            </tbody>
          </table>
        </section>
        <div v-else-if="!loadFailed" class="max-w-prose">
          <h2 class="text-xl font-extrabold text-ink">{{ $t('portfolio.empty') }}</h2>
          <p class="mt-2 text-base leading-relaxed text-soft" data-testid="portfolio-example">{{ $t('portfolio.exampleText') }}</p>
          <button type="button" class="btn-line mt-4" data-testid="portfolio-fill-example" @click="fillExample">{{ $t('portfolio.exampleButton') }}</button>
        </div>

        <section>
          <h2 id="add-position-label" class="text-xl font-extrabold text-ink">{{ $t('portfolio.add') }}</h2>
          <form class="mt-3 grid grid-cols-2 gap-3" aria-labelledby="add-position-label" novalidate @submit.prevent="addHolding">
            <SymbolField id="pos-symbol" v-model="newSymbol" class="col-span-2" />
            <div>
              <label for="pos-shares" class="mb-1 block text-[0.9375rem] text-soft">{{ $t('portfolio.shares') }}</label>
              <input id="pos-shares" v-model="newShares" type="number" min="0" step="any" inputmode="decimal" placeholder="10" class="field">
            </div>
            <div>
              <label for="pos-price" class="mb-1 block text-[0.9375rem] text-soft">{{ $t('portfolio.avgPrice') }}</label>
              <input id="pos-price" v-model="newAvgPrice" type="number" min="0" step="any" inputmode="decimal" placeholder="150" class="field">
            </div>
            <button type="submit" class="btn-primary col-span-2">{{ $t('portfolio.addBtn') }}</button>
          </form>
          <p class="mt-2 text-sm text-mute">{{ $t('portfolio.currencyNote') }}</p>
          <HelpHint class="mt-2" topic="portfolio" />
        </section>
      </div>
    </div>
  </div>
</template>
