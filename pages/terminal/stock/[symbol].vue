<script setup lang="ts">
import type { QuoteData, HistoryData } from '~/utils/types'
import KalmanAnalysis from '../../../components/KalmanAnalysis.vue'
import { useCurrency } from '~/composables/useCurrency'
import { isValidSymbol } from '~/utils/symbolPattern'
import { fmtNumber, fmtBillions, fmtFixed, fmtDate, currencySymbol } from '~/utils/format'
const { formatPrice, formatChange, formatChangePercent } = useCurrency()
const { locale, t } = useI18n()

const route = useRoute()
const symbol = route.params.symbol as string
usePageSeo('stock', {
  params: { symbol: symbol.toUpperCase() },
  breadcrumbs: [{ name: 'seo.breadcrumbs.terminal', path: '/terminal' }, { name: symbol.toUpperCase(), path: `/terminal/stock/${encodeURIComponent(symbol)}` }],
})

const quote = ref<QuoteData | null>(null)
const history = ref<HistoryData[]>([])
const range = ref<'1d' | '5d' | '1mo' | '3mo' | '6mo' | '1y'>('1mo')
const loading = ref(true)
const error = ref(false)
const historyCache = ref<Record<string, HistoryData[]>>({})

/** Subset of /api/fundamentals (FundamentalsSnapshot). Amounts are USD. */
interface Fundamentals {
  asOf: string
  eps: number | null
  netIncome: number | null
  equity: number | null
  shares: number | null
  bookValuePerShare: number | null
  operatingCashFlow: number | null
  freeCashFlow: number | null
  freeCashFlowPerShare: number | null
  coverage: number
}
const fundamentals = ref<Fundamentals | null>(null)

/** Optional panel: on any error the panel is simply not rendered. */
async function fetchFundamentals() {
  try {
    fundamentals.value = await $fetch<Fundamentals>('/api/fundamentals', { query: { symbol } })
  } catch {
    fundamentals.value = null
  }
}

function fmtUsd(v: number | null | undefined, digits = 2): string {
  if (v == null || !Number.isFinite(v)) return '-'
  const sign = v < 0 ? '-' : ''
  return sign + currencySymbol('USD', locale.value) + fmtFixed(Math.abs(v), locale.value, digits)
}

/** Large USD amounts in billions ("$1.25B"), smaller ones in whole dollars. */
function fmtUsdAmount(v: number | null | undefined): string {
  if (v == null || !Number.isFinite(v)) return '-'
  const sign = v < 0 ? '-' : ''
  const abs = Math.abs(v)
  return sign + (abs >= 1e9 ? fmtBillions(abs, locale.value, 2) : fmtUsd(abs, 0))
}

const fundamentalMetrics = computed(() => {
  const f = fundamentals.value
  if (!f) return []
  return [
    { key: 'eps', label: t('stock.eps'), value: fmtUsd(f.eps) },
    { key: 'bvps', label: t('stock.bookValuePerShare'), value: fmtUsd(f.bookValuePerShare) },
    { key: 'fcfps', label: t('stock.freeCashFlowPerShare'), value: fmtUsd(f.freeCashFlowPerShare) },
    { key: 'netIncome', label: t('stock.netIncome'), value: fmtUsdAmount(f.netIncome) },
    { key: 'fcf', label: t('stock.freeCashFlow'), value: fmtUsdAmount(f.freeCashFlow) },
    { key: 'ocf', label: t('stock.operatingCashFlow'), value: fmtUsdAmount(f.operatingCashFlow) },
    { key: 'equity', label: t('stock.equity'), value: fmtUsdAmount(f.equity) },
    { key: 'shares', label: t('stock.shares'), value: f.shares != null ? fmtNumber(f.shares, locale.value) : '-' },
    { key: 'coverage', label: t('stock.coverage'), value: fmtNumber(f.coverage * 100, locale.value, 0) + '%' },
  ]
})

async function fetchQuote() {
  try {
    const data = await $fetch('/api/quote', { query: { symbol } })
    quote.value = data as QuoteData
  } catch {
    // The page renders the "unavailable" state; nothing else to report.
    error.value = true
  }
}

function intervalForRange(r: string): string {
  switch (r) {
    case '1d': return '5m'
    case '5d': return '1h'
    default: return '1d'
  }
}

async function fetchHistory() {
  const key = `${range.value}:${intervalForRange(range.value)}`
  if (historyCache.value[key]) {
    history.value = historyCache.value[key]
    return
  }
  try {
    const data = await $fetch('/api/history', { query: { symbol, range: range.value, interval: intervalForRange(range.value) } })
    historyCache.value[key] = data as HistoryData[]
    history.value = data as HistoryData[]
  } catch {
    // Keep the previous chart; the quote panel still renders.
  }
}

onMounted(async () => {
  // A malformed symbol (e.g. a typed URL) would only earn three 400s: show the unavailable state directly.
  if (!isValidSymbol(symbol)) {
    error.value = true
    loading.value = false
    return
  }
  loading.value = true
  void fetchFundamentals()
  await Promise.all([fetchQuote(), fetchHistory()])
  loading.value = false
})

watch(range, () => {
  fetchHistory()
})
</script>

<template>
  <div v-if="loading" class="text-center text-[#ccc] py-20 text-sm animate-pulse-slow">
        {{ $t('stock.loading') }}
      </div>
      <div v-else-if="error" class="text-center py-20">
        <div class="text-[#ff1744] font-bold mb-2">{{ $t('stock.unavailable') }}</div>
        <div class="text-[#ccc] text-xs">{{ $t('stock.unavailableBody', { symbol }) }}</div>
      </div>
      <template v-else>
        <div v-if="quote" class="bg-[#111] border border-[#333] rounded p-4 mb-4" aria-live="polite" :aria-label="$t('stock.quoteAria')">
          <div class="flex items-center justify-between flex-wrap gap-2">
            <div>
              <h1 class="text-2xl font-bold font-mono text-[#00c853]">{{ symbol }}</h1>
              <div v-if="quote.shortName" class="text-sm text-[#bbb] font-sans">{{ quote.shortName }}</div>
            </div>
            <div class="text-right" :aria-label="$t('stock.priceAria')">
              <div class="text-3xl font-bold font-mono" :aria-label="$t('stock.currentAria', { v: formatPrice(quote.regularMarketPrice) })">{{ formatPrice(quote.regularMarketPrice) }}</div>
              <div
                class="text-sm font-mono"
                :class="quote.regularMarketChange == null ? 'text-[#888]' : quote.regularMarketChange >= 0 ? 'text-[#00c853]' : 'text-[#ff1744]'"
                :aria-label="$t('markets.changeAria', { v: `${formatChange(quote.regularMarketChange)} (${formatChangePercent(quote.regularMarketChangePercent)})` })"
              >
                {{ formatChange(quote.regularMarketChange) }}
                ({{ formatChangePercent(quote.regularMarketChangePercent) }})
              </div>
            </div>
          </div>

          <div class="grid grid-cols-2 md:grid-cols-4 gap-4 mt-4 text-xs">
            <div>
              <span class="text-[#ccc] font-sans">{{ $t('stock.open') }}: </span>
              <span class="text-white font-mono">{{ formatPrice(quote.regularMarketOpen) }}</span>
            </div>
            <div>
              <span class="text-[#ccc] font-sans">{{ $t('stock.high') }}: </span>
              <span class="text-white font-mono">{{ formatPrice(quote.regularMarketDayHigh) }}</span>
            </div>
            <div>
              <span class="text-[#ccc] font-sans">{{ $t('stock.low') }}: </span>
              <span class="text-white font-mono">{{ formatPrice(quote.regularMarketDayLow) }}</span>
            </div>
            <div>
              <span class="text-[#ccc] font-sans">{{ $t('stock.prevClose') }}: </span>
              <span class="text-white font-mono">{{ formatPrice(quote.regularMarketPreviousClose) }}</span>
            </div>
            <div>
              <span class="text-[#ccc] font-sans">{{ $t('stock.volume') }}: </span>
              <span class="text-white font-mono">{{ quote.regularMarketVolume != null ? fmtNumber(quote.regularMarketVolume, locale) : '-' }}</span>
            </div>
            <div>
              <span class="text-[#ccc] font-sans">{{ $t('stock.mktCap') }}: </span>
              <span class="text-white font-mono">{{ quote.marketCap ? fmtBillions(quote.marketCap, locale, 2) : '-' }}</span>
            </div>
            <div>
              <span class="text-[#ccc] font-sans">{{ $t('stock.high52') }}: </span>
              <span class="text-white font-mono">{{ formatPrice(quote.fiftyTwoWeekHigh) }}</span>
            </div>
            <div>
              <span class="text-[#ccc] font-sans">{{ $t('stock.low52') }}: </span>
              <span class="text-white font-mono">{{ formatPrice(quote.fiftyTwoWeekLow) }}</span>
            </div>
          </div>
        </div>

        <div class="bg-[#111] border border-[#333] rounded p-4">
          <div class="flex items-center gap-2 mb-4" role="group" :aria-label="$t('stock.rangeAria')">
            <button
              v-for="r in (['1d', '5d', '1mo', '3mo', '6mo', '1y'] as const)"
              :key="r"
              class="px-2 py-1 text-xs rounded transition-colors font-sans"
              :class="range === r
                ? 'bg-[#00c853] text-black font-bold'
                : 'bg-[#1a1a1a] text-[#bbb] hover:text-white'"
              @click="range = r"
              :aria-pressed="range === r"
              :aria-label="$t('stock.rangeOne', { r })"
            >
              {{ r.toUpperCase() }}
            </button>
          </div>
          <div v-if="history.length > 0">
            <ClientOnly><StockChart :data="history" /></ClientOnly>
          </div>
          <div v-else class="h-[400px] flex items-center justify-center text-[#ccc] text-sm" :aria-label="$t('stock.noChart')">
            {{ $t('stock.noChart') }}
          </div>
        </div>

        <div class="mt-4">
          <KalmanAnalysis :symbol="symbol" />
        </div>

        <div class="mt-4 grid grid-cols-1 xl:grid-cols-2 gap-4">
          <section
            v-if="fundamentals"
            class="bg-[#111] border border-[#333] rounded p-4"
            data-testid="stock-fundamentals"
            :aria-label="$t('stock.fundamentalsAria')"
          >
            <h2 class="text-xs tracking-wider text-[#ccc] font-sans mb-1">{{ $t('stock.fundamentals') }}</h2>
            <p class="text-[10px] text-[#888] font-sans mb-3">
              {{ $t('stock.fundamentalsAsOf', { date: fmtDate(fundamentals.asOf + 'T12:00:00', locale) }) }}.
              {{ $t('stock.fundamentalsNote') }}
            </p>
            <dl class="grid grid-cols-2 md:grid-cols-3 gap-x-4 gap-y-3 text-xs">
              <div v-for="m in fundamentalMetrics" :key="m.key">
                <dt class="text-[#ccc] font-sans">{{ m.label }}</dt>
                <dd class="text-white font-mono">{{ m.value }}</dd>
              </div>
            </dl>
          </section>

          <NewsFeed :symbol="symbol" :title="$t('stock.news', { symbol })" />
        </div>
      </template>
</template>
