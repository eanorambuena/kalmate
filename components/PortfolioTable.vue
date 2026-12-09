<script setup lang="ts">
const { t, locale } = useI18n()
import type { PortfolioHolding, QuoteData } from '../utils/types'
import { fmtNumber } from '~/utils/format'
import { useToast } from '../composables/useToast'
import { useCurrency } from '~/composables/useCurrency'

const { add: addToast } = useToast()
const { formatPrice, formatChange, formatChangePercent } = useCurrency()

const holdings = ref<PortfolioHolding[]>([])
const quotes = ref<Record<string, QuoteData>>({})
const newSymbol = ref('')
const newShares = ref('')
const newAvgPrice = ref('')
const searchResults = ref<any[]>([])
const searching = ref(false)
const showSearch = ref(false)
const loading = ref(true)
const loadFailed = ref(false)
let searchTimer: ReturnType<typeof setTimeout>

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

/**
 * Portfolio totals, one per quote currency. Kalmate does not convert between currencies, so adding
 * CLP and USD positions into one figure would be meaningless.
 */
const summaries = computed(() => {
  const groups = new Map<string, { currency: string | null; totalValue: number; totalCost: number }>()
  for (const h of holdings.value) {
    const q = quotes.value[h.symbol]
    if (!q) continue
    const currency = q.currency ?? null
    const key = currency ?? ''
    const g = groups.get(key) ?? { currency, totalValue: 0, totalCost: 0 }
    g.totalValue += h.shares * q.regularMarketPrice
    g.totalCost += h.shares * h.avgPrice
    groups.set(key, g)
  }
  return [...groups.values()]
    .filter(g => g.totalCost > 0)
    .map(g => ({ ...g, pnl: g.totalValue - g.totalCost, pnlPercent: ((g.totalValue - g.totalCost) / g.totalCost) * 100 }))
})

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

watch(newSymbol, (val) => {
  clearTimeout(searchTimer)
  if (val.length < 1) {
    searchResults.value = []
    showSearch.value = false
    return
  }
  searching.value = true
  searchTimer = setTimeout(async () => {
    try {
      const data = await $fetch(`/api/search?q=${encodeURIComponent(val)}`)
      searchResults.value = (data as any[]).slice(0, 8)
      showSearch.value = true
    } catch (e) {
      console.error(e)
      searchResults.value = []
      showSearch.value = true
    } finally {
      searching.value = false
    }
  }, 300)
})

/** Prefills the form with a sample position so a new user sees what each field means. Nothing is saved until Add. */
function fillExample() {
  newSymbol.value = 'AAPL'
  newShares.value = '10'
  newAvgPrice.value = '150'
  if (import.meta.client) document.getElementById('pos-symbol')?.focus()
}

function selectSearchResult(symbol: string) {
  newSymbol.value = symbol
  searchResults.value = []
  showSearch.value = false
}
</script>

<template>
  <div>
    <div class="bg-[#111] border border-[#2a2a2a] rounded-xl p-4 mb-4 card-hover">
      <h2 class="text-xs text-[#ccc] mb-1 tracking-wider font-sans font-normal" id="add-position-label">{{ $t('portfolio.add') }}</h2>
      <p class="text-[10px] text-[#888] font-sans mb-3">{{ $t('portfolio.currencyNote') }}</p>
      <form class="flex flex-wrap gap-2" aria-labelledby="add-position-label" novalidate @submit.prevent="addHolding">
        <div class="relative">
          <label for="pos-symbol" class="sr-only">{{ $t('table.symbol') }}</label>
          <input
            id="pos-symbol"
            v-model="newSymbol"
            :placeholder="$t('table.symbol')"
            class="bg-[#1a1a1a] border border-[#2a2a2a] rounded-lg px-3 py-1.5 text-sm w-24 text-white uppercase placeholder-[#555] focus:border-[#00c853] focus:outline-none transition-colors"
          />
          <div
            v-if="showSearch && newSymbol.length > 0"
            class="absolute top-full left-0 mt-1 bg-[#1a1a1a] border border-[#2a2a2a] rounded-lg shadow-xl z-50 min-w-[240px] overflow-hidden"
          >
            <div v-if="searching" class="text-center text-[#ccc] py-2 text-xs">{{ $t('search.searching') }}</div>
            <button
              v-for="r in searchResults"
              :key="r.symbol"
              type="button"
              class="w-full text-left px-3 py-2 hover:bg-[#2a2a2a] border-b border-[#222] last:border-0 transition-colors"
              @mousedown="selectSearchResult(r.symbol)"
            >
              <span class="text-[#00c853] font-mono text-sm">{{ r.symbol }}</span>
              <span class="text-[#ccc] text-xs ml-2 font-sans">{{ r.exchange }}</span>
              <div v-if="r.shortname || r.longname" class="text-[#bbb] text-xs truncate font-sans">{{ r.shortname || r.longname }}</div>
            </button>
          </div>
        </div>
        <label for="pos-shares" class="sr-only">{{ $t('portfolio.shares') }}</label>
        <input
          id="pos-shares"
          v-model="newShares"
          :placeholder="$t('portfolio.sharesU')"
          type="number"
          min="0"
          step="any"
          inputmode="decimal"
          class="bg-[#1a1a1a] border border-[#2a2a2a] rounded-lg px-3 py-1.5 text-sm w-20 text-white placeholder-[#555] focus:border-[#00c853] focus:outline-none transition-colors"
        />
        <label for="pos-price" class="sr-only">{{ $t('portfolio.avgPrice') }}</label>
        <input
          id="pos-price"
          v-model="newAvgPrice"
          :placeholder="$t('portfolio.avg')"
          type="number"
          min="0"
          step="any"
          inputmode="decimal"
          class="bg-[#1a1a1a] border border-[#2a2a2a] rounded-lg px-3 py-1.5 text-sm w-24 text-white placeholder-[#555] focus:border-[#00c853] focus:outline-none transition-colors"
        />
        <button
          type="submit"
          class="bg-[#00c853] text-black px-4 py-1.5 rounded-lg text-sm font-bold hover:bg-[#00e060] hover:shadow-lg hover:shadow-[#00c853]/20 active:scale-95 transition-all duration-200 font-sans"
        >
          {{ $t('portfolio.addBtn') }}
        </button>
      </form>
    </div>

    <div v-if="loadFailed && !loading" role="alert" class="bg-[#1a1111] border border-[#ff1744]/40 rounded-xl p-3 mb-3 text-xs text-[#ddd] flex flex-wrap items-center gap-2" data-testid="portfolio-load-error">
      {{ $t('portfolio.loadFailed') }}
      <button type="button" class="underline text-[#2979ff] hover:text-white" @click="loading = true; fetchPortfolio()">{{ $t('common.retry') }}</button>
    </div>

    <!-- Skeleton -->
    <div v-if="loading" role="status" :aria-label="$t('common.loading')" class="bg-[#111] border border-[#2a2a2a] rounded-xl overflow-hidden">
      <div class="p-4 space-y-3">
        <div class="skeleton h-4 w-40 mb-4" />
        <div v-for="i in 3" :key="i" class="flex items-center gap-3">
          <div class="skeleton h-4 w-16" />
          <div class="skeleton h-4 w-12" />
          <div class="skeleton h-4 w-20" />
          <div class="skeleton h-4 w-20" />
          <div class="skeleton h-4 w-24" />
          <div class="skeleton h-4 w-20" />
        </div>
      </div>
    </div>

    <!-- Summary: one row per quote currency -->
    <section v-else-if="holdings.length > 0" class="bg-[#111] border border-[#2a2a2a] rounded-xl p-4 mb-3 card-hover" aria-live="polite" aria-labelledby="portfolio-summary-label">
      <h2 id="portfolio-summary-label" class="text-xs text-[#ccc] mb-3 tracking-wider font-sans font-normal">{{ $t('portfolio.summary') }}</h2>
      <div v-if="summaries.length === 0" class="text-xs text-[#888] font-sans" role="status">{{ $t('common.loading') }}</div>
      <div v-for="sum in summaries" :key="sum.currency ?? ''" class="mb-2 last:mb-0">
        <div v-if="summaries.length > 1" class="text-[10px] text-[#888] font-sans mb-1">{{ sum.currency ? $t('portfolio.inCurrency', { currency: sum.currency }) : $t('portfolio.unknownCurrency') }}</div>
        <dl class="grid grid-cols-3 gap-4 text-center">
          <div class="bg-[#1a1a1a] rounded-lg p-3">
            <dt class="text-[10px] text-[#999] font-sans uppercase tracking-wider">{{ $t('portfolio.total') }}</dt>
            <dd class="text-lg font-mono font-bold mt-1 animate-count-up">{{ formatPrice(sum.totalValue, sum.currency) }}</dd>
          </div>
          <div class="bg-[#1a1a1a] rounded-lg p-3">
            <dt class="text-[10px] text-[#999] font-sans uppercase tracking-wider">{{ $t('portfolio.pnl') }}</dt>
            <dd class="text-lg font-mono font-bold mt-1" :class="sum.pnl >= 0 ? 'text-[#00c853]' : 'text-[#ff1744]'">{{ formatPrice(sum.pnl, sum.currency) }}</dd>
          </div>
          <div class="bg-[#1a1a1a] rounded-lg p-3">
            <dt class="text-[10px] text-[#999] font-sans uppercase tracking-wider">{{ $t('portfolio.return') }}</dt>
            <dd class="text-lg font-mono font-bold mt-1" :class="sum.pnlPercent >= 0 ? 'text-[#00c853]' : 'text-[#ff1744]'">{{ formatChangePercent(sum.pnlPercent) }}</dd>
          </div>
        </dl>
      </div>
    </section>

    <div class="bg-[#111] border border-[#2a2a2a] relative rounded-xl overflow-x-auto card-hover">
      <table class="w-full text-sm">
        <thead>
          <tr class="border-b border-[#2a2a2a] text-[#ccc] text-xs">
            <th scope="col" class="text-left px-3 py-2.5 font-sans">{{ $t('table.symbol') }}</th>
            <th scope="col" class="text-right px-3 py-2.5 font-sans">{{ $t('portfolio.sharesU') }}</th>
            <th scope="col" class="text-right px-3 py-2.5 font-sans">{{ $t('portfolio.avg') }}</th>
            <th scope="col" class="text-right px-3 py-2.5 font-sans">{{ $t('portfolio.current') }}</th>
            <th scope="col" class="text-right px-3 py-2.5 font-sans">{{ $t('portfolio.pnl') }}</th>
            <th scope="col" class="text-right px-3 py-2.5 font-sans">{{ $t('portfolio.value') }}</th>
            <th scope="col" class="text-right px-3 py-2.5"><span class="sr-only">{{ $t('portfolio.actions') }}</span></th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="holdings.length === 0">
            <td colspan="7" class="text-center text-[#ccc] py-12 text-xs font-sans">
              <p>{{ $t('portfolio.empty') }}</p>
              <p class="mt-2 text-[#999]" data-testid="portfolio-example">{{ $t('portfolio.exampleText') }}</p>
              <button
                type="button"
                class="mt-3 rounded-md border border-[#333] px-3 py-1.5 text-[#ccc] hover:border-[#00c853] hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#00c853]"
                data-testid="portfolio-fill-example"
                @click="fillExample"
              >
                {{ $t('portfolio.exampleButton') }}
              </button>
            </td>
          </tr>
          <tr
            v-for="(h, i) in holdings"
            :key="h.id"
            class="border-b border-[#1a1a1a] hover:bg-[#1a1a1a] transition-colors duration-150"
          >
            <th scope="row" class="px-3 py-2.5 text-left font-mono font-bold">
              <NuxtLink :to="`/terminal/stock/${h.symbol}`" class="text-[#00c853] hover:underline">{{ h.symbol }}</NuxtLink>
            </th>
            <td class="px-3 py-2.5 text-right font-mono">{{ fmtNumber(h.shares, locale, 0, 6) }}</td>
            <td class="px-3 py-2.5 text-right font-mono">{{ formatPrice(h.avgPrice, currencyOf(h.symbol)) }}</td>
            <td class="px-3 py-2.5 text-right font-mono font-medium">
              <span v-if="quotes[h.symbol]" class="animate-count-up" :style="{ animationDelay: `${i * 50}ms` }">
                {{ formatPrice(quotes[h.symbol]!.regularMarketPrice, currencyOf(h.symbol)) }}
              </span>
              <span v-else class="text-[#888]">...</span>
            </td>
            <td
              class="px-3 py-2.5 text-right font-mono font-medium"
              :class="calcPnL(h) ? (calcPnL(h)!.pnl >= 0 ? 'text-[#00c853]' : 'text-[#ff1744]') : ''"
            >
              <span v-if="calcPnL(h)" class="animate-count-up" :style="{ animationDelay: `${i * 50}ms` }">
                {{ formatChange(calcPnL(h)!.pnl, currencyOf(h.symbol)) }} ({{ formatChangePercent(calcPnL(h)!.pnlPercent) }})
              </span>
              <span v-else class="text-[#888]">...</span>
            </td>
            <td class="px-3 py-2.5 text-right font-mono font-medium">
              <span v-if="calcPnL(h)" class="animate-count-up" :style="{ animationDelay: `${i * 50}ms` }">
                {{ formatPrice(calcPnL(h)!.currentValue, currencyOf(h.symbol)) }}
              </span>
              <span v-else class="text-[#888]">...</span>
            </td>
            <td class="px-3 py-2.5 text-right">
              <button
                v-if="deletingId !== h.id"
                type="button"
                class="text-[#888] hover:text-[#ff1744] text-xs transition-colors px-2 py-1"
                :title="$t('common.delete')"
                :aria-label="$t('portfolio.deleteOne', { symbol: h.symbol })"
                @click="confirmDelete(h.id)"
              >
                <span aria-hidden="true">✕</span>
              </button>
              <span v-else class="flex justify-end gap-1 text-xs">
                <button type="button" class="text-[#ff1744] font-bold px-2 py-1 hover:text-[#ff5252] transition-colors" :aria-label="$t('portfolio.confirmDelete', { symbol: h.symbol })" @click="deleteHolding(h.id)">{{ $t('common.del') }}</button>
                <button type="button" class="text-[#999] hover:text-[#ccc] px-2 py-1 transition-colors" :aria-label="$t('common.cancel')" @click="cancelDelete">&times;</button>
              </span>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>
