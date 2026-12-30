<script setup lang="ts">
import type { QuoteData, HistoryData } from '~/utils/types'
import KalmanAnalysis from '../../../components/KalmanAnalysis.vue'
import { useCurrency } from '~/composables/useCurrency'
import { isValidSymbol } from '~/utils/symbolPattern'
import { DOLLAR_SYMBOLS } from '~/utils/dollar'
import { fmtNumber, fmtFixed, fmtDate, fmtCompactAmount, currencySymbol } from '~/utils/format'
const { formatPrice, formatChange } = useCurrency()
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
  <div v-if="unavailable" class="mx-auto max-w-xl px-5 py-20">
    <h1 class="text-3xl font-extrabold text-ink">{{ $t('stock.unavailable') }}</h1>
    <p class="mt-3 text-base text-soft">{{ $t('stock.unavailableBody', { symbol }) }}</p>
    <p class="mt-1 text-base text-soft">{{ $t('stock.searchHint') }}</p>
    <NuxtLink to="/terminal" class="btn-primary mt-6">{{ $t('common.backToTerminal') }}</NuxtLink>
  </div>
  <div v-else>
    <div class="paper">
      <section class="mx-auto flex max-w-[90rem] items-start justify-between gap-4 px-5 pb-3 pt-1 xl:px-12 xl:pt-3" aria-labelledby="stock-heading">
        <div class="min-w-0">
          <h1 id="stock-heading" class="text-2xl font-extrabold leading-tight text-ink xl:text-[1.75rem]">{{ symbol }}</h1>
          <p v-if="quote?.shortName" class="truncate text-base font-semibold text-soft">{{ quote.shortName }}</p>
          <p v-if="quote" class="text-sm text-mute" data-testid="stock-quote-meta">
            <span v-if="quote.exchangeName">{{ quote.exchangeName }} · </span>{{ ccy ? $t('stock.pricesIn', { currency: ccy }) : $t('stock.currencyUnknown') }}
          </p>
          <div v-else-if="quoteState === 'failed'" role="alert" class="mt-1 max-w-prose text-base text-soft" data-testid="stock-quote-error">
            {{ $t('stock.quoteFailed') }}
            <button type="button" class="min-h-[2.75rem] font-bold text-accent underline underline-offset-4" @click="fetchQuote()">{{ $t('common.retry') }}</button>
          </div>
          <p v-else role="status" class="text-sm text-mute">{{ $t('stock.loading') }}</p>
        </div>
        <div v-if="quote" class="flex-none text-right" aria-live="polite" aria-atomic="true">
          <div class="font-display text-[2rem] font-extrabold leading-none tracking-[-0.02em] tabular-nums text-ink sm:text-4xl xl:text-6xl">
            <span class="sr-only">{{ $t('stock.currentPrice') }}: </span>{{ formatPrice(quote.regularMarketPrice, ccy) }}
          </div>
          <div class="mt-1.5 text-base xl:text-lg">
            <span class="sr-only">{{ $t('stock.change') }}: </span><ChangeText :value="quote.regularMarketChangePercent" />
            <span class="ml-1.5 text-[0.9375rem] tabular-nums text-mute">{{ formatChange(quote.regularMarketChange, ccy) }}</span>
          </div>
        </div>
      </section>

      <KalmanAnalysis :symbol="symbol" :change-percent="quote?.regularMarketChangePercent ?? null">
        <template #stats>
          <dl v-if="quote" class="grid grid-cols-2 gap-x-6 sm:grid-cols-4">
            <div v-for="s in quoteStats" :key="s.key" class="flex items-baseline justify-between gap-2 border-t border-earth-seam py-2 sm:block xl:py-3">
              <dt class="text-sm text-dust">{{ s.label }}</dt>
              <dd class="text-[0.9375rem] font-bold tabular-nums xl:text-lg">{{ s.value }}</dd>
            </div>
          </dl>
          <HelpHint topic="kalman" earth />
          <HelpHint v-if="quote" topic="quote" earth />
        </template>
      </KalmanAnalysis>
    </div>

    <div class="relative -mt-6 rounded-t-[1.75rem] bg-panel px-5 pb-12 pt-6 xl:px-12 xl:pb-16 xl:pt-8">
      <div class="mx-auto max-w-[84rem]">
        <ClientOnly><DollarCard v-if="quote && DOLLAR_SYMBOLS.includes(symbol.toUpperCase())" :key="symbol" :symbol="symbol.toUpperCase()" :price="quote.regularMarketPrice" /></ClientOnly>
        <section :aria-label="$t('stock.chartSection')">
          <div class="mb-3 flex flex-wrap items-center justify-between gap-3">
            <h2 class="text-xl font-extrabold text-ink">{{ $t('stock.candles') }}</h2>
            <div class="flex w-full gap-1.5 sm:w-auto" role="group" :aria-label="$t('stock.rangeAria')">
              <button
                v-for="r in RANGES"
                :key="r"
                type="button"
                class="min-h-[2.75rem] flex-1 rounded-xl px-2 text-[0.9375rem] font-bold transition-colors sm:flex-none sm:px-3.5"
                :class="range === r ? 'bg-primary text-onprimary' : 'bg-raised text-ink hover:bg-line'"
                :aria-pressed="range === r"
                @click="range = r"
              >
                {{ $t(`stock.ranges.${r}.short`) }}<span class="sr-only"> ({{ $t(`stock.ranges.${r}.long`) }})</span>
              </button>
            </div>
          </div>
          <div v-if="historyState === 'failed'" role="alert" class="flex h-[364px] flex-col items-center justify-center gap-2 text-base text-soft sm:h-[434px]" data-testid="stock-history-error">
            {{ $t('stock.historyFailed') }}
            <button type="button" class="min-h-[2.75rem] font-bold text-accent underline underline-offset-4" @click="fetchHistory()">{{ $t('common.retry') }}</button>
          </div>
          <div v-else-if="history.length > 0" :aria-busy="historyState === 'loading'">
            <ClientOnly><StockChart :data="history" :currency="quote?.currency ?? null" /><template #fallback><div class="h-[364px] sm:h-[434px]" /></template></ClientOnly>
          </div>
          <div v-else-if="historyState === 'loading'" role="status" class="flex h-[364px] items-center justify-center text-base text-soft sm:h-[434px]">
            {{ $t('common.loading') }}
          </div>
          <div v-else class="flex h-[364px] items-center justify-center text-base text-soft sm:h-[434px]">
            {{ $t('stock.noChart') }}
          </div>
          <p v-if="!isPro" class="mt-3 text-[0.9375rem] text-mute" data-testid="stock-pro-hint">
            {{ $t('stock.proHint') }}
            <NuxtLink to="/terminal/pricing" class="font-bold text-accent underline-offset-4 hover:underline">{{ $t('stock.proHintLink') }}</NuxtLink>
          </p>
        </section>

        <div class="mt-12 grid gap-x-16 gap-y-10 xl:grid-cols-2">
          <section v-if="fundamentals" data-testid="stock-fundamentals" :aria-label="$t('stock.fundamentalsAria')">
            <h2 class="pb-2 text-xl font-extrabold text-ink">{{ $t('stock.fundamentals') }}</h2>
            <dl>
              <div v-for="m in fundamentalMetrics" :key="m.key" class="flex min-h-[3rem] items-center justify-between gap-4 border-t border-line">
                <dt class="text-base text-ink">{{ m.label }}</dt>
                <dd class="text-base font-bold tabular-nums text-ink">{{ m.value }}</dd>
              </div>
            </dl>
            <p class="mt-2 text-sm text-mute">
              {{ $t('stock.fundamentalsAsOf', { date: fmtDate(fundamentals.asOf + 'T12:00:00', locale) }) }}.
              {{ $t('stock.fundamentalsNote') }}
            </p>
            <HelpHint topic="fundamentals" />
          </section>

          <!-- server:false data: render only on the client so SSR and hydration markup match. -->
          <ClientOnly><NewsFeed :key="symbol" :symbol="symbol" :title="$t('stock.news', { symbol })" /></ClientOnly>
        </div>
      </div>
    </div>
  </div>
</template>
