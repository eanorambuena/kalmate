<script setup lang="ts">
const { t, locale } = useI18n()
import { Workflow } from '@lucide/vue'
import { fmtDate, fmtFixed, fmtPrice, fmtSigned } from '~/utils/format'
import { tremorOf } from '~/utils/tremor'
const engineError = useEngineError()

interface KalmanData {
  symbol: string
  /** ISO quote currency of the prices, or null when unknown. */
  currency?: string | null
  /** Unix seconds. */
  timestamps: number[]
  prices: number[]
  smoothed: number[]
  deviationPct: number | null
  position: 'above' | 'below' | null
  predicted: number[]
  lower: number[]
  upper: number[]
  lastPrice: number | null
  predictedPrice: number | null
  backtest: { skill: number; hitRate: number; coverage: number; n: number }
  error?: string
}

const STEPS = 15

/** Sessions shown per horizon; the analysis always runs over the whole year. */
const HORIZONS = { '1mo': 22, '3mo': 64, '6mo': 127, '1y': Infinity } as const
type Horizon = keyof typeof HORIZONS
const HORIZON_KEYS = Object.keys(HORIZONS) as Horizon[]
const FLAT = Array.from({ length: 8 }, () => 1)

const props = withDefaults(defineProps<{
  symbol: string
  /** Live move of the day in percent, from the quote. */
  changePercent?: number | null
}>(), { changePercent: null })

const { data, error, refresh } = await useAsyncData(
  () => `kalman-${props.symbol}`,
  () => $fetch<KalmanData>('/api/kalman', { query: { symbol: props.symbol, range: '1y', predict: STEPS } }),
  { default: () => null as KalmanData | null, server: false, lazy: true }
)

/** Coded API errors (e.g. 422 notEnoughData) show their translated text; anything else a generic one. */
const errorText = computed(() => {
  const body = (error.value as { data?: { data?: { code?: string, params?: Record<string, string | number> } } } | null)?.data?.data
  return (body?.code && engineError({ errorCode: body.code, errorParams: body.params }))
    || (data.value?.error && engineError(data.value))
    || t('kalman.loadFailed')
})

const ready = computed(() => (data.value && !data.value.error && data.value.prices?.length ? data.value : null))
const horizon = ref<Horizon>('3mo')
const active = ref<number | null>(null)
watch([horizon, () => props.symbol], () => { active.value = null })

/** The part of the year on screen. */
const view = computed(() => {
  const d = ready.value
  if (!d) return null
  const from = Math.max(0, d.prices.length - HORIZONS[horizon.value])
  return {
    prices: d.prices.slice(from),
    trend: d.smoothed.slice(from),
    timestamps: d.timestamps.slice(from),
    forecast: d.predicted.length ? { predicted: d.predicted, lower: d.lower, upper: d.upper } : null,
  }
})

const tremor = computed(() => tremorOf(ready.value?.prices, props.changePercent))

/** "1.6% above its trend, and today moved as usual": the whole analysis in one sentence. */
const statement = computed(() => {
  const d = ready.value
  if (!d?.position || d.deviationPct == null) return ''
  const text = t(`kalman.statement.${d.position}`, { pct: fmtFixed(Math.abs(d.deviationPct) * 100, locale.value, 1) })
  return tremor.value ? `${text} ${t(`kalman.statement.${tremor.value.level}`)}` : `${text}.`
})

/** The day under the pointer or the arrow keys. */
const picked = computed(() => {
  const v = view.value
  const i = active.value
  if (!v || i === null || v.prices[i] === undefined) return null
  return {
    date: fmtDate(v.timestamps[i]! * 1000, locale.value, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }),
    price: formatPrice(v.prices[i]),
    trend: formatPrice(v.trend[i]),
    move: i > 0 ? `${fmtSigned((v.prices[i]! / v.prices[i - 1]! - 1) * 100, locale.value, 2)}%` : '',
  }
})

function formatPrice(v: number | null | undefined): string {
  return fmtPrice(v, locale.value, data.value?.currency)
}

const skillText = computed(() => {
  const b = data.value?.backtest
  if (!b?.n) return t('kalman.noHistory')
  const verdict = b.skill > 0
    ? t('kalman.beat', { v: fmtFixed(b.skill * 100, locale.value, 1) })
    : t('kalman.notBeat', { v: fmtFixed(b.skill * 100, locale.value, 1) })
  return t('kalman.skill', { n: b.n, steps: STEPS, verdict, hit: fmtFixed(b.hitRate * 100, locale.value, 0), cov: fmtFixed(b.coverage * 100, locale.value, 0) })
})
</script>

<template>
  <div>
    <div class="mx-auto max-w-[90rem] px-5 xl:px-12">
      <p v-if="ready" class="max-w-[24ch] text-balance font-display text-2xl font-extrabold leading-[1.15] tracking-[-0.02em] text-ink sm:text-3xl sm:leading-[1.15] xl:text-[2.75rem] xl:leading-[1.1]" data-testid="kalman-statement">{{ statement }}</p>
      <div v-else-if="!error && !data?.error" role="status" :aria-label="$t('common.loading')" class="space-y-2">
        <div class="skeleton h-7 w-72 max-w-full xl:h-11 xl:w-[36rem]" />
        <div class="skeleton h-7 w-56 max-w-full xl:h-11 xl:w-[28rem]" />
      </div>
      <div v-else role="alert" class="max-w-prose rounded-2xl border border-line bg-panel px-4 py-3 text-base text-soft">
        <h2 class="font-bold text-ink">{{ $t('kalman.title') }}</h2>
        {{ errorText }}
        <button type="button" class="ml-1 min-h-[2.75rem] font-bold text-accent underline underline-offset-4" @click="refresh()">{{ $t('common.retry') }}</button>
      </div>

      <div v-if="ready" class="mt-3 flex gap-1.5 xl:mt-4" role="group" :aria-label="$t('kalman.horizonAria')">
        <button
          v-for="h in HORIZON_KEYS"
          :key="h"
          type="button"
          class="min-h-[2.75rem] flex-1 rounded-xl px-4 text-[0.9375rem] font-bold transition-colors sm:flex-none"
          :class="horizon === h ? 'bg-primary text-onprimary' : 'bg-panel text-ink hover:bg-raised'"
          :aria-pressed="horizon === h"
          :data-testid="`horizon-${h}`"
          @click="horizon = h"
        >
          {{ $t(`stock.ranges.${h}.short`) }}<span class="sr-only"> ({{ $t(`stock.ranges.${h}.long`) }})</span>
        </button>
      </div>
    </div>

    <MountainChart
      v-if="!error"
      v-model:active="active"
      class="h-[17rem] sm:h-[22rem] xl:h-[26rem]"
      :class="view ? '' : 'opacity-60'"
      :prices="view?.prices ?? FLAT"
      :trend="view?.trend ?? FLAT"
      :forecast="view?.forecast ?? null"
      :label="view ? $t('kalman.chartAria', { symbol }) : ''"
      :interactive="Boolean(view)"
      :ground="0.76"
      :top="view ? 0.05 : 0.45"
      :base="0.17"
    >
      <template v-if="view">
        <span class="pointer-events-none absolute bottom-[29%] left-5 text-sm font-bold text-cream xl:left-12 xl:text-base">{{ $t('kalman.trendAt', { price: formatPrice(picked ? view.trend[active!] : view.trend[view.trend.length - 1]) }) }}</span>
        <span v-if="view.forecast" class="pointer-events-none absolute bottom-[29%] right-3 text-right text-sm font-bold text-cream xl:right-12 xl:text-base">{{ $t('kalman.inDays', { n: STEPS, price: formatPrice(ready!.predictedPrice) }) }}</span>
        <p v-if="picked" class="pointer-events-none absolute left-5 top-1 rounded-xl bg-primary px-3 py-1.5 text-sm text-onprimary xl:left-12" data-testid="mountain-day">
          {{ picked.date }} <strong class="tabular-nums">{{ picked.price }}</strong> <span v-if="picked.move" class="tabular-nums">{{ picked.move }}</span>
        </p>
      </template>
    </MountainChart>
    <p class="sr-only" aria-live="polite">{{ picked ? $t('kalman.dayAria', { date: picked.date, price: picked.price, trend: picked.trend, move: picked.move || '-' }) : '' }}</p>

    <div class="bg-earth text-cream" :class="error ? 'mt-6 pt-6' : 'pt-3'">
      <div class="mx-auto grid max-w-[90rem] gap-x-14 gap-y-6 px-5 pb-12 xl:grid-cols-[20rem_minmax(0,1.3fr)_minmax(0,1fr)] xl:px-12 xl:pb-14">
        <div v-if="tremor" class="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-5 xl:block">
          <p class="leading-tight xl:mb-5">
            <span class="block font-display text-2xl font-extrabold xl:text-[2rem]">{{ $t('tremor.times', { times: fmtFixed(tremor.ratio, locale, 1) }) }}</span>
            <span class="text-sm text-dust xl:text-base">{{ $t('tremor.usualToday') }}</span>
          </p>
          <TremorScale :ratio="tremor.ratio" :level="tremor.level" />
        </div>
        <div :class="tremor ? '' : 'xl:col-span-2'"><slot name="stats" /></div>
        <div v-if="ready" class="text-[0.9375rem] text-dust">
          <h2 class="text-lg font-bold text-cream">{{ $t('kalman.title') }}</h2>
          <p class="text-sm">{{ symbol }} · {{ $t('kalman.subtitle') }}</p>
          <p class="mt-2 text-pretty" data-testid="kalman-plain">{{ $t('kalman.plain') }}</p>
          <p class="mt-2 text-pretty">{{ skillText }} {{ $t('kalman.disclaimer') }}</p>
          <NuxtLink to="/terminal/pipeline" class="mt-1 inline-flex min-h-[2.75rem] items-center gap-2.5 text-base font-bold text-glow underline-offset-4 hover:underline" data-testid="kalman-open-pipeline">
            <Workflow class="h-5 w-5" aria-hidden="true" />{{ $t('kalman.openPipeline') }}
          </NuxtLink>
        </div>
      </div>
    </div>
  </div>
</template>
