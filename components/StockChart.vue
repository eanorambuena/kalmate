<script setup lang="ts">
import { createChart, ColorType, CandlestickSeries, HistogramSeries, CrosshairMode } from 'lightweight-charts'
import type { IChartApi, ISeriesApi, MouseEventParams, Time, UTCTimestamp } from 'lightweight-charts'
import { fmtFixed, fmtPrice, intlLocale, priceDecimals } from '~/utils/format'
import { summarize, changeVsPrevious, stepIndex, indexAtOrBefore } from '~/utils/chart-summary'

interface ChartData {
  timestamp: number
  open: number
  high: number
  low: number
  close: number
  volume: number
}

const props = withDefaults(defineProps<{
  data: ChartData[]
  /** ISO quote currency of the prices (CLP shows no decimals); null when unknown. */
  currency?: string | null
}>(), { currency: null })

const { t, locale } = useI18n()
const uid = useId()
const container = ref<HTMLDivElement | null>(null)
/** Index of the bar under the crosshair (pointer, tap or keyboard); null shows the latest bar. */
const active = ref<number | null>(null)
/** Text read out by screen readers when the keyboard moves the selection. */
const announced = ref('')

let chart: IChartApi | null = null
let candles: ISeriesApi<'Candlestick'> | null = null
let volume: ISeriesApi<'Histogram'> | null = null

const UP = '#00c853'
const DOWN = '#ff5252'

/** Bars sorted by time with unique seconds; lightweight-charts rejects anything else. */
const bars = computed(() => {
  const byTime = new Map<number, ChartData>()
  for (const d of props.data ?? []) {
    if ([d?.timestamp, d?.open, d?.high, d?.low, d?.close].every(Number.isFinite)) byTime.set(Math.floor(d.timestamp), d)
  }
  return [...byTime.values()].sort((a, b) => a.timestamp - b.timestamp)
})

const intraday = computed(() => {
  const b = bars.value
  if (b.length < 2) return false
  return (b[b.length - 1]!.timestamp - b[0]!.timestamp) / (b.length - 1) < 86_400
})

const decimals = computed(() => priceDecimals(props.currency))
const tag = computed(() => intlLocale(locale.value))
const price = (v: number | null | undefined) => fmtPrice(v, locale.value, props.currency)
const num = (v: number) => fmtFixed(v, locale.value, decimals.value)
const compact = (v: number) => Number.isFinite(v) ? v.toLocaleString(tag.value, { notation: 'compact', maximumFractionDigits: 1 }) : '—'
const pct = (v: number | null | undefined) => v == null || !Number.isFinite(v) ? '—' : `${v > 0 ? '+' : v < 0 ? '-' : ''}${fmtFixed(Math.abs(v * 100), locale.value, 2)}%`
const signed = (v: number) => `${v > 0 ? '+' : v < 0 ? '-' : ''}${price(Math.abs(v))}`

function fmtWhen(ts: number): string {
  const opts: Intl.DateTimeFormatOptions = intraday.value
    ? { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'UTC' }
    : { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC' }
  return new Date(ts * 1000).toLocaleString(tag.value, opts)
}

const legend = computed(() => {
  const b = bars.value
  const i = active.value ?? b.length - 1
  const bar = b[i]
  if (!bar) return null
  const ch = changeVsPrevious(b.map(x => x.close), i)
  return {
    date: fmtWhen(bar.timestamp),
    open: price(bar.open), high: price(bar.high), low: price(bar.low), close: price(bar.close),
    volume: compact(bar.volume),
    change: ch ? `${signed(ch.abs)} (${pct(ch.pct)})` : '',
    dir: ch ? Math.sign(ch.abs) : 0,
  }
})

const summary = computed(() => {
  const s = summarize(bars.value.map(b => ({ time: b.timestamp, value: b.close, high: b.high, low: b.low })))
  if (!s) return t('chart.empty')
  return t('chart.summary', {
    from: fmtWhen(s.from), to: fmtWhen(s.to), first: price(s.first), last: price(s.last),
    high: price(s.high), low: price(s.low), change: signed(s.change), pct: pct(s.changePct),
  })
})

function legendText(): string {
  const l = legend.value
  if (!l) return ''
  return `${l.date}: ${t('chart.open')} ${l.open}, ${t('chart.high')} ${l.high}, ${t('chart.low')} ${l.low}, ${t('chart.close')} ${l.close}, ${t('chart.volume')} ${l.volume}${l.change ? `, ${t('chart.change')} ${l.change}` : ''}`
}

function reducedMotion(): boolean {
  return typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
}

function onCrosshair(param: MouseEventParams<Time>) {
  if (typeof param.time !== 'number') {
    // Pointer left the chart: keep a keyboard selection, otherwise go back to the latest bar.
    if (param.sourceEvent || param.point === undefined) active.value = null
    return
  }
  const i = indexAtOrBefore(bars.value.map(b => ({ time: b.timestamp })), param.time)
  active.value = i >= 0 ? i : null
}

function init() {
  const el = container.value
  if (!el || chart) return
  chart = createChart(el, {
    autoSize: true,
    layout: { background: { type: ColorType.Solid, color: '#0a0a0a' }, textColor: '#a3a3a3', fontSize: 12, attributionLogo: false },
    localization: { locale: tag.value, priceFormatter: num },
    grid: { vertLines: { color: '#161616' }, horzLines: { color: '#1c1c1c' } },
    crosshair: { mode: CrosshairMode.Normal },
    rightPriceScale: { borderColor: '#2a2a2a', scaleMargins: { top: 0.08, bottom: 0.26 } },
    timeScale: { borderColor: '#2a2a2a', rightOffset: 2, fixLeftEdge: true, fixRightEdge: true, minBarSpacing: 2 },
    // Vertical swipes and the mouse wheel scroll the page; horizontal drags pan, pinch and the buttons zoom.
    handleScroll: { mouseWheel: false, pressedMouseMove: true, horzTouchDrag: true, vertTouchDrag: false },
    handleScale: { mouseWheel: false, pinch: true, axisPressedMouseMove: { time: true, price: false }, axisDoubleClickReset: true },
    kineticScroll: { touch: !reducedMotion(), mouse: false },
  })
  // Up bars are hollow and down bars filled, so direction does not depend on telling red from green.
  candles = chart.addSeries(CandlestickSeries, {
    upColor: 'rgba(0,0,0,0)', borderUpColor: UP, wickUpColor: UP,
    downColor: DOWN, borderDownColor: DOWN, wickDownColor: DOWN,
    priceLineVisible: true, lastValueVisible: true,
  })
  volume = chart.addSeries(HistogramSeries, {
    color: '#5c6b8a88', priceFormat: { type: 'volume' }, priceScaleId: 'volume',
    lastValueVisible: false, priceLineVisible: false,
  })
  chart.priceScale('volume').applyOptions({ scaleMargins: { top: 0.8, bottom: 0 } })
  chart.subscribeCrosshairMove(onCrosshair)
  chart.subscribeClick(onCrosshair)
  setData()
}

function setData() {
  if (!chart || !candles || !volume) return
  const d = decimals.value
  chart.applyOptions({
    timeScale: { timeVisible: intraday.value, secondsVisible: false },
    localization: { locale: tag.value, priceFormatter: num },
  })
  candles.applyOptions({ priceFormat: { type: 'price', precision: d, minMove: 1 / 10 ** d } })
  candles.setData(bars.value.map(b => ({ time: b.timestamp as UTCTimestamp, open: b.open, high: b.high, low: b.low, close: b.close })))
  volume.setData(bars.value.map(b => ({ time: b.timestamp as UTCTimestamp, value: Number.isFinite(b.volume) ? b.volume : 0 })))
  active.value = null
  fit()
}

function fit() {
  chart?.timeScale().fitContent()
  chart?.priceScale('right').applyOptions({ autoScale: true })
}

function zoom(factor: number) {
  const ts = chart?.timeScale()
  const r = ts?.getVisibleLogicalRange()
  if (!ts || !r) return
  const mid = (r.from + r.to) / 2
  const half = Math.max(5, ((r.to - r.from) / 2) * factor)
  ts.setVisibleLogicalRange({ from: mid - half, to: mid + half })
}

function onKey(e: KeyboardEvent) {
  if (e.key === 'Escape') {
    active.value = null
    chart?.clearCrosshairPosition()
    return
  }
  const i = stepIndex(e.key, active.value, bars.value.length)
  if (i == null || !chart || !candles) return
  e.preventDefault()
  active.value = i
  const bar = bars.value[i]!
  const ts = chart.timeScale()
  const r = ts.getVisibleLogicalRange()
  if (r && (i < r.from || i > r.to)) {
    const span = r.to - r.from
    const from = i < r.from ? i - 1 : i - span + 1
    ts.setVisibleLogicalRange({ from, to: from + span })
  }
  chart.setCrosshairPosition(bar.close, bar.timestamp as UTCTimestamp, candles)
  announced.value = legendText()
}

watch(bars, () => nextTick(setData))
watch([locale, () => props.currency], () => setData())

onMounted(() => nextTick(init))
onBeforeUnmount(() => {
  if (chart) {
    chart.unsubscribeCrosshairMove(onCrosshair)
    chart.unsubscribeClick(onCrosshair)
    chart.remove()
  }
  chart = null; candles = null; volume = null
})
</script>

<template>
  <div class="flex flex-col gap-1.5" data-testid="stock-chart">
    <div class="flex flex-col-reverse sm:flex-row sm:items-start gap-1.5 sm:gap-2">
      <!-- Fixed height so hovering never shifts the layout; wraps to two lines on phones. -->
      <div class="flex-1 min-w-0 min-h-[2.5rem] sm:min-h-[1.25rem] flex flex-wrap items-baseline gap-x-3 gap-y-0.5 text-[11px] sm:text-xs font-mono tabular-nums" data-testid="stock-chart-legend" aria-hidden="true">
        <template v-if="legend">
          <span class="text-[#bbb] font-sans">{{ legend.date }}</span>
          <span><span class="text-[#888]">{{ $t('chart.open') }}</span> <span class="text-white">{{ legend.open }}</span></span>
          <span><span class="text-[#888]">{{ $t('chart.high') }}</span> <span class="text-white">{{ legend.high }}</span></span>
          <span><span class="text-[#888]">{{ $t('chart.low') }}</span> <span class="text-white">{{ legend.low }}</span></span>
          <span><span class="text-[#888]">{{ $t('chart.close') }}</span> <span class="text-white">{{ legend.close }}</span></span>
          <span><span class="text-[#888]">{{ $t('chart.volume') }}</span> <span class="text-[#ccc]">{{ legend.volume }}</span></span>
          <span v-if="legend.change" data-testid="stock-chart-change" :class="legend.dir > 0 ? 'text-[#00e676]' : legend.dir < 0 ? 'text-[#ff6e6e]' : 'text-[#ccc]'">
            {{ legend.dir > 0 ? '▲' : legend.dir < 0 ? '▼' : '■' }} {{ legend.change }}
          </span>
        </template>
      </div>
      <div class="flex items-center justify-end gap-1 flex-none">
        <button type="button" class="w-8 h-8 sm:w-7 sm:h-7 rounded bg-[#1a1a1a] text-[#ccc] hover:text-white text-base leading-none" :title="$t('chart.zoomOut')" :aria-label="$t('chart.zoomOut')" @click="zoom(1.5)">−</button>
        <button type="button" class="w-8 h-8 sm:w-7 sm:h-7 rounded bg-[#1a1a1a] text-[#ccc] hover:text-white text-base leading-none" :title="$t('chart.zoomIn')" :aria-label="$t('chart.zoomIn')" @click="zoom(1 / 1.5)">+</button>
        <button type="button" class="h-8 sm:h-7 px-2 rounded bg-[#1a1a1a] text-[#ccc] hover:text-white text-xs" :title="$t('chart.resetTitle')" data-testid="stock-chart-reset" @click="fit">{{ $t('chart.reset') }}</button>
      </div>
    </div>
    <div
      ref="container"
      class="relative h-[280px] sm:h-[400px] rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2979ff]"
      tabindex="0"
      role="group"
      aria-roledescription="chart"
      :aria-label="$t('stock.chartAria')"
      :aria-describedby="`${uid}-sum ${uid}-hint`"
      data-testid="stock-chart-canvas"
      @keydown="onKey"
    />
    <p :id="`${uid}-sum`" class="sr-only" data-testid="stock-chart-summary">{{ summary }}</p>
    <p :id="`${uid}-hint`" class="sr-only">{{ $t('chart.keyHint') }}</p>
    <p class="sr-only" aria-live="polite" data-testid="stock-chart-live">{{ announced }}</p>
  </div>
</template>
