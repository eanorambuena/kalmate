<script setup lang="ts">
const { t, locale } = useI18n()
import { fmtFixed, fmtPrice } from '~/utils/format'
const engineError = useEngineError()
import PipelineChart, { type ChartLine } from './pipeline/PipelineChart.vue'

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

const props = defineProps<{
  symbol: string
}>()

const { data, pending, error, refresh } = await useAsyncData(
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

/** Median spacing of the last points, so forecast steps land on trading days. */
function stepMs(ts: number[]): number {
  const gaps = ts.slice(-30).slice(1).map((t, i) => t - ts.slice(-30)[i]!).sort((a, b) => a - b)
  return (gaps[Math.floor(gaps.length / 2)] ?? 86_400) * 1000
}

const lines = computed<ChartLine[]>(() => {
  const d = data.value
  if (!d || d.error || !d.prices?.length) return []
  const ms = d.timestamps.map(t => t * 1000)
  const out: ChartLine[] = [
    { key: 'price', label: t('kalman.price'), unit: 'price', color: '#9e9e9e', points: d.prices.map((v, i) => ({ timestamp: ms[i]!, value: v })) },
    { key: 'trend', label: t('kalman.trend'), unit: 'price', color: '#00c853', points: d.smoothed.map((v, i) => ({ timestamp: ms[i]!, value: v })) },
  ]
  if (d.predicted.length) {
    const last = ms[ms.length - 1]!
    const lastPrice = d.prices[d.prices.length - 1]!
    const step = stepMs(d.timestamps)
    out.push({
      key: 'forecast',
      label: t('kalman.band'),
      unit: 'price',
      color: '#2979ff',
      points: [
        { timestamp: last, value: lastPrice, lower: lastPrice, upper: lastPrice },
        ...d.predicted.map((v, i) => ({ timestamp: last + (i + 1) * step, value: v, lower: d.lower[i], upper: d.upper[i] })),
      ],
    })
  }
  return out
})

function formatPrice(v: number | null | undefined): string {
  return fmtPrice(v, locale.value, data.value?.currency)
}

function pct(v: number | null | undefined, digits = 1): string {
  return v != null && Number.isFinite(v) ? `${v > 0 ? '+' : ''}${fmtFixed(v * 100, locale.value, digits)}%` : '-'
}

const positionLabel = computed(() => {
  const p = data.value?.position
  return p === 'above' ? t('kalman.above') : p === 'below' ? t('kalman.below') : '-'
})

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
  <div v-if="pending" role="status" :aria-label="$t('common.loading')" class="bg-[#111] border border-[#2a2a2a] rounded-xl p-5">
    <div class="flex items-center gap-3 mb-4">
      <div class="w-32 h-4 bg-[#2a2a2a] rounded animate-pulse" />
      <div class="w-20 h-4 bg-[#2a2a2a] rounded animate-pulse" />
    </div>
    <div class="h-64 bg-[#2a2a2a] rounded animate-pulse" />
  </div>

  <div v-else-if="error || data?.error" role="alert" class="bg-[#111] border border-[#2a2a2a] rounded-xl p-5 text-[#aaa] text-sm">
    <h3 class="text-white font-bold text-base mb-1">{{ $t('kalman.title') }}</h3>
    {{ errorText }}
    <button type="button" class="ml-2 underline text-[#2979ff] hover:text-white" @click="refresh()">{{ $t('common.retry') }}</button>
  </div>

  <div v-else-if="data" class="bg-[#111] border border-[#2a2a2a] rounded-xl p-3 sm:p-5">
    <div class="flex flex-wrap items-start justify-between gap-4 mb-4">
      <div>
        <h3 class="text-white font-bold text-base">{{ $t('kalman.title') }}</h3>
        <p class="text-[#aaa] text-xs font-mono">{{ symbol }} · {{ $t('kalman.subtitle') }}</p>
        <p class="mt-1 max-w-prose text-[#ccc] text-xs" data-testid="kalman-plain">{{ $t('kalman.plain') }}</p>
      </div>
      <div class="flex items-center gap-4 text-xs">
        <div class="text-center">
          <p class="text-[#aaa]">{{ $t('kalman.price') }}</p>
          <p class="text-white font-bold">{{ formatPrice(data.lastPrice) }}</p>
        </div>
        <div class="text-center">
          <p class="text-[#aaa]">{{ $t('kalman.forecastD', { n: STEPS }) }}</p>
          <p class="text-white font-bold">{{ formatPrice(data.predictedPrice) }}</p>
        </div>
        <div class="text-center">
          <p class="text-[#aaa]">{{ $t('kalman.vsTrend') }}</p>
          <p class="font-bold" :class="data.position === 'above' ? 'text-[#ffab40]' : 'text-[#40c4ff]'">
            {{ positionLabel }} <span class="font-mono font-normal">{{ pct(data.deviationPct) }}</span>
          </p>
        </div>
      </div>
    </div>

    <PipelineChart
      v-if="lines.length"
      :lines="lines"
      height="clamp(240px, 60vw, 320px)"
      size="page"
      :currency="data.currency ?? null"
      initial-horizon="6M"
      :aria-label="$t('kalman.chartAria', { symbol })"
    />

    <p class="mt-3 text-[11px] text-[#aaa]">{{ skillText }}</p>
    <p class="mt-1 text-[10px] text-[#999]">{{ $t('kalman.disclaimer') }}</p>
    <NuxtLink to="/terminal/pipeline" class="mt-3 inline-block text-xs text-[#2979ff] hover:text-white hover:underline" data-testid="kalman-open-pipeline">{{ $t('kalman.openPipeline') }}</NuxtLink>
    <HelpHint topic="kalman" />
  </div>
</template>
