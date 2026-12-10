<script setup lang="ts">
import type { QuoteData, HistoryData } from '~/utils/types'
import KalmanAnalysis from '../../../components/KalmanAnalysis.vue'
import { useCurrency } from '~/composables/useCurrency'
import { isValidSymbol } from '~/utils/symbolPattern'
import { fmtNumber, fmtFixed, fmtDate, fmtCompactAmount, currencySymbol } from '~/utils/format'
const { formatPrice, formatChange, formatChangePercent } = useCurrency()
const { locale, t } = useI18n()
const { isPro } = usePlan()

const route = useRoute()
/** Reactive: navigating from one stock to another (e.g. via search) reuses this page instance. */
const symbol = computed(() => String(route.params.symbol ?? ''))
const validSymbol = computed(() => isValidSymbol(symbol.value))
usePageSeo('stock', {
  params: { symbol: symbol.value.toUpperCase() },
  breadcrumbs: [{ name: 'seo.breadcrumbs.terminal', path: '/terminal' }, { name: symbol.value.toUpperCase(), path: `/terminal/stock/${encodeURIComponent(symbol.value)}` }],
})

type Range = '1d' | '5d' | '1mo' | '3mo' | '6mo' | '1y'
const RANGES: readonly Range[] = ['1d', '5d', '1mo', '3mo', '6mo', '1y']

const quote = ref<QuoteData | null>(null)
/** 'notFound' hides the page (unknown symbol); 'failed' only replaces the quote card with a retry. */
const quoteState = ref<'loading' | 'ok' | 'notFound' | 'failed'>('loading')
const history = ref<HistoryData[]>([])
const historyState = ref<'loading' | 'ok' | 'failed'>('loading')
const range = ref<Range>('1mo')
const historyCache = new Map<string, HistoryData[]>()
/** Bumped on every history request and symbol change; older responses are ignored. */
let historyToken = 0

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

function statusOf(err: unknown): number | undefined {
  const e = err as { statusCode?: number; status?: number; response?: { status?: number } } | null
  return e?.statusCode ?? e?.status ?? e?.response?.status
}

/** Optional panel: on any error the panel is simply not rendered. */
async function fetchFundamentals(sym: string) {
  try {
    const f = await $fetch<Fundamentals>('/api/fundamentals', { query: { symbol: sym } })
    if (sym === symbol.value) fundamentals.value = f
  } catch {
    if (sym === symbol.value) fundamentals.value = null
  }
}

async function fetchQuote(sym = symbol.value) {
  quoteState.value = 'loading'
  try {
    const data = await $fetch<QuoteData>('/api/quote', { query: { symbol: sym } })
    if (sym !== symbol.value) return
    quote.value = data
    quoteState.value = 'ok'
  } catch (err) {
    if (sym !== symbol.value) return
    // Only an unknown symbol hides the page; an outage keeps the chart, analysis and news usable.
    quoteState.value = statusOf(err) === 404 ? 'notFound' : 'failed'
  }
}

function intervalForRange(r: Range): string {
  switch (r) {
    case '1d': return '5m'
    case '5d': return '1h'
    default: return '1d'
  }
}

async function fetchHistory() {
  const sym = symbol.value
  const r = range.value
  const key = `${sym}:${r}:${intervalForRange(r)}`
  const token = ++historyToken
  const cached = historyCache.get(key)
  if (cached) {
    history.value = cached
    historyState.value = 'ok'
    return
  }
  historyState.value = 'loading'
  try {
    const data = await $fetch<HistoryData[]>('/api/history', { query: { symbol: sym, range: r, interval: intervalForRange(r) } })
    historyCache.set(key, data)
    if (token !== historyToken) return
    history.value = data
    historyState.value = 'ok'
  } catch {
    if (token !== historyToken) return
    historyState.value = 'failed'
  }
}

async function load() {
  historyToken++
  quote.value = null
  fundamentals.value = null
  history.value = []
  // A malformed symbol (e.g. a typed URL) would only earn three 400s: show the unavailable state directly.
  if (!validSymbol.value) return
  void fetchFundamentals(symbol.value)
  await Promise.all([fetchQuote(), fetchHistory()])
}

onMounted(load)
watch(symbol, load)
watch(range, fetchHistory)

const loading = computed(() => validSymbol.value && quoteState.value === 'loading' && !quote.value && historyState.value === 'loading')
const unavailable = computed(() => !validSymbol.value || quoteState.value === 'notFound')

const ccy = computed(() => quote.value?.currency ?? null)
const changeClass = computed(() => {
  const c = quote.value?.regularMarketChange
  return c == null ? 'text-[#888]' : c >= 0 ? 'text-[#00c853]' : 'text-[#ff1744]'
})

const quoteStats = computed(() => {
  const q = quote.value
  if (!q) return []
  return [
    { key: 'open', label: t('stock.open'), value: formatPrice(q.regularMarketOpen, ccy.value) },
    { key: 'high', label: t('stock.high'), value: formatPrice(q.regularMarketDayHigh, ccy.value) },
    { key: 'low', label: t('stock.low'), value: formatPrice(q.regularMarketDayLow, ccy.value) },
    { key: 'prev', label: t('stock.prevClose'), value: formatPrice(q.regularMarketPreviousClose, ccy.value) },
    { key: 'volume', label: t('stock.volume'), value: q.regularMarketVolume != null ? fmtNumber(q.regularMarketVolume, locale.value) : '-' },
    { key: 'cap', label: t('stock.mktCap'), value: q.marketCap ? fmtCompactAmount(q.marketCap, locale.value, ccy.value) : '-' },
    { key: 'high52', label: t('stock.high52'), value: formatPrice(q.fiftyTwoWeekHigh, ccy.value) },
    { key: 'low52', label: t('stock.low52'), value: formatPrice(q.fiftyTwoWeekLow, ccy.value) },
  ]
})

function fmtUsd(v: number | null | undefined, digits = 2): string {
  if (v == null || !Number.isFinite(v)) return '-'
  const sign = v < 0 ? '-' : ''
  return sign + currencySymbol('USD', locale.value) + fmtFixed(Math.abs(v), locale.value, digits)
}

const fundamentalMetrics = computed(() => {
  const f = fundamentals.value
  if (!f) return []
  const amount = (v: number | null) => fmtCompactAmount(v, locale.value, 'USD')
  return [
    { key: 'eps', label: t('stock.eps'), value: fmtUsd(f.eps) },
    { key: 'bvps', label: t('stock.bookValuePerShare'), value: fmtUsd(f.bookValuePerShare) },
    { key: 'fcfps', label: t('stock.freeCashFlowPerShare'), value: fmtUsd(f.freeCashFlowPerShare) },
    { key: 'netIncome', label: t('stock.netIncome'), value: amount(f.netIncome) },
    { key: 'fcf', label: t('stock.freeCashFlow'), value: amount(f.freeCashFlow) },
    { key: 'ocf', label: t('stock.operatingCashFlow'), value: amount(f.operatingCashFlow) },
    { key: 'equity', label: t('stock.equity'), value: amount(f.equity) },
    { key: 'shares', label: t('stock.shares'), value: f.shares != null ? fmtNumber(f.shares, locale.value) : '-' },
    { key: 'coverage', label: t('stock.coverage'), value: fmtNumber(f.coverage * 100, locale.value, 0) + '%' },
  ]
})
</script>

<template>
  <div v-if="unavailable" class="text-center py-20">
    <h1 class="text-[#ff1744] font-bold mb-2 text-base">{{ $t('stock.unavailable') }}</h1>
    <p class="text-[#ccc] text-xs mb-4">{{ $t('stock.unavailableBody', { symbol }) }}</p>
    <p class="text-[#aaa] text-xs mb-4">{{ $t('stock.searchHint') }}</p>
    <NuxtLink to="/terminal" class="text-[#00c853] hover:underline text-sm font-sans">{{ $t('common.backToTerminal') }}</NuxtLink>
  </div>
  <div v-else-if="loading" role="status" class="text-center text-[#ccc] py-20 text-sm animate-pulse-slow">
    <h1 class="sr-only">{{ symbol }}</h1>
    {{ $t('stock.loading') }}
  </div>
  <template v-else>
    <section v-if="quote" class="bg-[#111] border border-[#333] rounded p-4 mb-4" :aria-labelledby="'stock-heading'">
      <div class="flex items-center justify-between flex-wrap gap-2">
        <div>
          <h1 id="stock-heading" class="text-2xl font-bold font-mono text-[#00c853]">{{ symbol }}</h1>
          <div v-if="quote.shortName" class="text-sm text-[#bbb] font-sans">{{ quote.shortName }}</div>
          <div class="text-[10px] text-[#888] font-sans mt-0.5" data-testid="stock-quote-meta">
            <span v-if="quote.exchangeName">{{ quote.exchangeName }} · </span>{{ ccy ? $t('stock.pricesIn', { currency: ccy }) : $t('stock.currencyUnknown') }}
          </div>
        </div>
        <div class="text-right" aria-live="polite" aria-atomic="true">
          <div class="text-3xl font-bold font-mono">
            <span class="sr-only">{{ $t('stock.currentPrice') }}: </span>{{ formatPrice(quote.regularMarketPrice, ccy) }}
          </div>
          <div class="text-sm font-mono" :class="changeClass">
            <span class="sr-only">{{ $t('stock.change') }}: </span>{{ formatChange(quote.regularMarketChange, ccy) }}
            ({{ formatChangePercent(quote.regularMarketChangePercent) }})
          </div>
        </div>
      </div>

      <dl class="grid grid-cols-2 md:grid-cols-4 gap-4 mt-4 text-xs">
        <div v-for="s in quoteStats" :key="s.key" class="flex gap-1">
          <dt class="text-[#ccc] font-sans">{{ s.label }}:</dt>
          <dd class="text-white font-mono">{{ s.value }}</dd>
        </div>
      </dl>
      <HelpHint topic="quote" />
    </section>
    <section v-else class="bg-[#111] border border-[#333] rounded p-4 mb-4" aria-labelledby="stock-heading">
      <h1 id="stock-heading" class="text-2xl font-bold font-mono text-[#00c853]">{{ symbol }}</h1>
      <div v-if="quoteState === 'failed'" role="alert" class="text-[#aaa] text-xs mt-2" data-testid="stock-quote-error">
        {{ $t('stock.quoteFailed') }}
        <button type="button" class="ml-2 underline text-[#2979ff] hover:text-white" @click="fetchQuote()">{{ $t('common.retry') }}</button>
      </div>
      <div v-else role="status" class="text-[#aaa] text-xs mt-2">{{ $t('stock.loading') }}</div>
    </section>

    <section class="bg-[#111] border border-[#333] rounded p-4" :aria-label="$t('stock.chartSection')">
      <div class="flex flex-wrap items-center gap-2 mb-4" role="group" :aria-label="$t('stock.rangeAria')">
        <button
          v-for="r in RANGES"
          :key="r"
          type="button"
          class="px-2 py-1 min-w-[2.25rem] min-h-[1.75rem] text-xs rounded transition-colors font-sans"
          :class="range === r
            ? 'bg-[#00c853] text-black font-bold'
            : 'bg-[#1a1a1a] text-[#bbb] hover:text-white'"
          :aria-pressed="range === r"
          @click="range = r"
        >
          {{ $t(`stock.ranges.${r}.short`) }}<span class="sr-only"> ({{ $t(`stock.ranges.${r}.long`) }})</span>
        </button>
      </div>
      <div v-if="historyState === 'failed'" role="alert" class="h-[364px] sm:h-[434px] flex flex-col items-center justify-center gap-2 text-[#ccc] text-sm" data-testid="stock-history-error">
        {{ $t('stock.historyFailed') }}
        <button type="button" class="underline text-[#2979ff] hover:text-white text-xs" @click="fetchHistory()">{{ $t('common.retry') }}</button>
      </div>
      <div v-else-if="history.length > 0" :aria-busy="historyState === 'loading'">
        <ClientOnly><StockChart :data="history" :currency="quote?.currency ?? null" /><template #fallback><div class="h-[364px] sm:h-[434px]" /></template></ClientOnly>
      </div>
      <div v-else-if="historyState === 'loading'" role="status" class="h-[364px] sm:h-[434px] flex items-center justify-center text-[#ccc] text-sm animate-pulse-slow">
        {{ $t('common.loading') }}
      </div>
      <div v-else class="h-[364px] sm:h-[434px] flex items-center justify-center text-[#ccc] text-sm">
        {{ $t('stock.noChart') }}
      </div>
    </section>

    <div class="mt-4">
      <KalmanAnalysis :symbol="symbol" />
      <p v-if="!isPro" class="mt-2 text-[11px] text-[#888] font-sans" data-testid="stock-pro-hint">
        {{ $t('stock.proHint') }}
        <NuxtLink to="/terminal/pricing" class="text-[#2979ff] hover:underline">{{ $t('stock.proHintLink') }}</NuxtLink>
      </p>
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
        <HelpHint topic="fundamentals" />
        <dl class="grid grid-cols-2 md:grid-cols-3 gap-x-4 gap-y-3 text-xs">
          <div v-for="m in fundamentalMetrics" :key="m.key">
            <dt class="text-[#ccc] font-sans">{{ m.label }}</dt>
            <dd class="text-white font-mono">{{ m.value }}</dd>
          </div>
        </dl>
      </section>

      <NewsFeed :key="symbol" :symbol="symbol" :title="$t('stock.news', { symbol })" />
    </div>
  </template>
</template>
