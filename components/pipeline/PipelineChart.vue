<template>
  <div class="flex flex-col gap-1.5">
    <div class="flex items-center gap-1 flex-wrap">
      <div class="flex items-center gap-0.5 bg-raised rounded-md p-0.5" role="group" :aria-label="$t('chart.range')">
        <button
          v-for="h in HORIZONS"
          :key="h"
          type="button"
          class="nodrag rounded font-medium transition-colors"
          :class="[btnSize, h === horizon ? 'bg-line text-ink' : 'text-mute hover:text-ink']"
          :aria-pressed="h === horizon"
          @click="setHorizon(h)"
        >{{ h === 'ALL' ? $t('chart.all') : h }}</button>
      </div>
      <div class="flex-1" />
      <button
        type="button"
        class="nodrag rounded font-medium transition-colors"
        :class="[btnSize, logScale ? 'bg-line text-ink' : 'text-mute hover:text-ink']"
        :title="$t('chart.logTitle')"
        :aria-pressed="logScale"
        @click="logScale = !logScale"
      >{{ $t('chart.log') }}</button>
      <button
        type="button"
        class="nodrag rounded font-medium text-mute hover:text-ink"
        :class="btnSize"
        :title="$t('chart.resetTitle')"
        data-testid="chart-reset"
        @click="fitAll"
      >{{ $t('chart.reset') }}</button>
      <slot name="actions" />
    </div>

    <div class="relative flex-none" :style="{ height }">
      <div
        ref="container"
        class="nodrag nowheel nopan absolute inset-0 rounded-md overflow-hidden focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        tabindex="0"
        role="group"
        aria-roledescription="chart"
        :aria-label="ariaLabel ?? $t('chart.aria')"
        :aria-describedby="`${uid}-sum ${uid}-hint`"
        data-testid="pipeline-chart"
        @keydown="onKey"
      />
      <div
        class="pointer-events-none absolute top-1 left-1.5 z-10 flex flex-col gap-0.5 leading-tight max-w-[80%] bg-panel/75 rounded px-1 py-0.5 font-mono tabular-nums"
        :class="size === 'node' ? 'text-[10px]' : 'text-[11px] sm:text-xs'"
        data-testid="chart-legend"
      >
        <span v-if="legend.date" class="text-mute" aria-hidden="true">{{ legend.date }}<span v-if="legend.change" class="ml-1.5" :class="legend.dir > 0 ? 'text-up' : legend.dir < 0 ? 'text-down' : 'text-soft'">{{ legend.dir > 0 ? '▲' : legend.dir < 0 ? '▼' : '■' }} {{ legend.change }}</span></span>
        <span v-if="legend.ohlc" class="text-soft" aria-hidden="true">{{ legend.ohlc }}</span>
        <div v-if="legend.rows.length" class="flex flex-col gap-0.5" role="group" :aria-label="$t('chart.seriesLegend')">
          <button
            v-for="row in legend.rows"
            :key="row.key"
            type="button"
            class="nodrag flex items-center gap-1 min-w-0 text-left font-sans"
            :class="[toggleable ? 'pointer-events-auto cursor-pointer hover:bg-ink/5 rounded -mx-0.5 px-0.5' : 'cursor-default', hidden.has(row.key) ? 'opacity-45' : '']"
            :disabled="!toggleable"
            :aria-pressed="toggleable ? !hidden.has(row.key) : undefined"
            :title="toggleable ? $t('chart.toggle', { label: row.label }) : undefined"
            :data-testid="`chart-toggle-${row.key}`"
            @click="toggle(row.key)"
          >
            <span class="w-2.5 flex-shrink-0 rounded-sm" :class="row.dashed ? 'h-0 border-t border-dashed' : 'h-0.5'" :style="row.dashed ? { borderColor: row.color } : { backgroundColor: row.color }" />
            <span class="text-soft truncate" :class="hidden.has(row.key) ? 'line-through' : ''">{{ row.label }}</span>
            <span class="font-mono text-ink">{{ row.value }}</span>
          </button>
        </div>
      </div>
    </div>
    <p :id="`${uid}-sum`" class="sr-only" data-testid="chart-summary">{{ summary }}</p>
    <p :id="`${uid}-hint`" class="sr-only">{{ $t('chart.keyHint') }}</p>
    <p class="sr-only" aria-live="polite" data-testid="chart-live">{{ announced }}</p>
  </div>
</template>


<script setup lang="ts">
import { computed, onMounted, onBeforeUnmount, ref, watch, nextTick, useId } from 'vue'
import {
  createChart, ColorType, CrosshairMode, LineSeries, CandlestickSeries, LineStyle, PriceScaleMode,
  type IChartApi, type ISeriesApi, type SeriesType, type UTCTimestamp, type MouseEventParams,
} from 'lightweight-charts'
import { formatValue as formatValueIn } from '../../utils/pipeline/values'
import { intlLocale, fmtFixed, fmtPrice, priceDecimals } from '../../utils/format'
import {
  HORIZONS, toLineData, toBandData, toCandleData, assignPanes, visibleFrom, legendAt,
  type ChartPoint, type LinePoint, type CandlePoint,
} from '../../utils/lw-chart'
import { summarize, changeVsPrevious, stepIndex, indexAtOrBefore } from '../../utils/chart-summary'

export interface ChartLine {
  key: string
  label: string
  unit?: string
  color: string
  points: ChartPoint[]
}

const props = withDefaults(defineProps<{
  lines: ChartLine[]
  candles?: { timestamp: number; open: number; high: number; low: number; close: number }[] | null
  height?: string
  initialHorizon?: string
  ariaLabel?: string
  /** ISO quote currency of 'price' values (CLP shows no decimals); null keeps the plain number format. */
  currency?: string | null
  /** 'node' inside a pipeline node, 'page' embedded in a scrolling page, 'full' in the expanded view. */
  size?: 'node' | 'page' | 'full'
}>(), { candles: null, height: '220px', initialHorizon: '1Y', ariaLabel: undefined, currency: null, size: 'node' })

const { t, locale } = useI18n()
const { theme, color } = useTheme()
const uid = useId()
const localeTag = computed(() => intlLocale(locale.value))
function formatValue(v: any, unit?: string): string {
  if (props.currency && (unit ?? 'price') === 'price' && typeof v === 'number' && Number.isFinite(v)) {
    return fmtPrice(v, locale.value, props.currency)
  }
  return formatValueIn(v, unit, localeTag.value)
}
/** Axis labels: the currency's decimals without the prefix, to keep the scale narrow. */
function axisValue(v: number, unit: string): string {
  if (props.currency && unit === 'price') return fmtFixed(v, locale.value, priceDecimals(props.currency))
  return formatValueIn(v, unit, localeTag.value)
}
const container = ref<HTMLDivElement>()
const horizon = ref<string>(props.initialHorizon)
const logScale = ref(false)
const btnSize = computed(() => props.size === 'node' ? 'px-1.5 py-0.5 text-[10px]' : 'px-2 py-1.5 sm:py-1 text-xs')
/** Keys of the series the user has hidden from the legend. */
const hidden = ref(new Set<string>())
const toggleable = computed(() => props.lines.length > 1)
const announced = ref('')

let chart: IChartApi | null = null
let lastTime = 0
let drawn: { line: ChartLine; data: LinePoint[]; series: ISeriesApi<SeriesType>[] }[] = []
let candleData: CandlePoint[] = []
let candleSeries: ISeriesApi<'Candlestick'> | null = null
/** Index into the primary series (candles, else the first line) chosen with the keyboard. */
let keyIndex: number | null = null

type LegendRow = { key: string; label: string; color: string; value: string; dashed: boolean }
const legend = ref<{ date: string; ohlc: string; change: string; dir: number; rows: LegendRow[] }>({ date: '', ohlc: '', change: '', dir: 0, rows: [] })
const summaryData = ref<ReturnType<typeof summarize>>(null)

function fmtDate(ts: number): string {
  return new Date(ts * 1000).toLocaleDateString(localeTag.value, { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC' })
}
const pct = (v: number | null | undefined) => v == null || !Number.isFinite(v) ? '—' : `${v > 0 ? '+' : v < 0 ? '-' : ''}${fmtFixed(Math.abs(v * 100), locale.value, 2)}%`
const signedValue = (v: number, unit: string) => `${v > 0 ? '+' : v < 0 ? '-' : ''}${formatValue(Math.abs(v), unit)}`

/** Times and values the keyboard steps over and the change is measured on. */
function primary(): { unit: string; data: { time: number; value: number }[] } {
  if (candleData.length) return { unit: 'price', data: candleData.map(c => ({ time: c.time, value: c.close })) }
  const first = drawn[0]
  return { unit: first?.line.unit ?? 'price', data: first?.data ?? [] }
}

const summary = computed(() => {
  const s = summaryData.value
  if (!s) return t('chart.empty')
  const unit = primary().unit
  return t('chart.summary', {
    from: fmtDate(s.from), to: fmtDate(s.to), first: formatValue(s.first, unit), last: formatValue(s.last, unit),
    high: formatValue(s.high, unit), low: formatValue(s.low, unit), change: signedValue(s.change, unit), pct: pct(s.changePct),
  })
})

function updateLegend(time: number | null) {
  const rows = drawn.map(({ line, data }) => ({
    key: line.key, label: line.label, color: line.color, dashed: line.points.some(p => Number.isFinite(p.lower)),
    value: formatValue(legendAt(data, time), line.unit ?? 'price'),
  }))
  let ohlc = ''
  if (candleData.length) {
    const idx = time == null ? candleData.length - 1 : indexAtOrBefore(candleData, time)
    const c = idx >= 0 ? candleData[idx] : undefined
    if (c) ohlc = `${t('chart.open')} ${formatValue(c.open, 'price')}  ${t('chart.high')} ${formatValue(c.high, 'price')}  ${t('chart.low')} ${formatValue(c.low, 'price')}  ${t('chart.close')} ${formatValue(c.close, 'price')}`
  }
  let change = ''
  let dir = 0
  if (time != null) {
    const p = primary()
    const ch = changeVsPrevious(p.data.map(d => d.value), indexAtOrBefore(p.data, time))
    if (ch) {
      dir = Math.sign(ch.abs)
      change = `${signedValue(ch.abs, p.unit)} (${pct(ch.pct)})`
    }
  }
  // Only date the legend while hovering: at rest the lines end on different days (a forecast runs ahead).
  legend.value = { date: time != null ? fmtDate(time) : '', ohlc, change, dir, rows }
}

function onCrosshair(param: MouseEventParams) {
  if (param.sourceEvent) keyIndex = null
  updateLegend(typeof param.time === 'number' ? param.time : null)
}

function priceFormat(unit: string) {
  const d = props.currency && unit === 'price' ? priceDecimals(props.currency) : 4
  return { type: 'custom' as const, minMove: 1 / 10 ** d, formatter: (v: number) => axisValue(v, unit) }
}

function reducedMotion(): boolean {
  return typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
}

function build() {
  destroy()
  const el = container.value
  if (!el) return
  const inPage = props.size === 'page'
  chart = createChart(el, {
    autoSize: true,
    layout: {
      background: { type: ColorType.Solid, color: color('panel') },
      textColor: color('mute'),
      fontFamily: "'Red Hat Text', system-ui, sans-serif",
      fontSize: props.size === 'node' ? 10 : 12,
      attributionLogo: false,
      panes: { separatorColor: color('line'), enableResize: true },
    },
    localization: { locale: localeTag.value },
    grid: { vertLines: { color: color('grid-fine') }, horzLines: { color: color('grid-bold') } },
    crosshair: { mode: CrosshairMode.Normal },
    rightPriceScale: { borderColor: color('line'), mode: logScale.value ? PriceScaleMode.Logarithmic : PriceScaleMode.Normal },
    timeScale: { borderColor: color('line'), rightOffset: 3, fixLeftEdge: true },
    // In a scrolling page the wheel scrolls the page; nodes and the expanded view zoom with it.
    // Vertical swipes always scroll the page; horizontal drags pan.
    handleScroll: { mouseWheel: !inPage, pressedMouseMove: true, horzTouchDrag: true, vertTouchDrag: false },
    handleScale: { mouseWheel: !inPage, pinch: true, axisPressedMouseMove: true },
    kineticScroll: { touch: !reducedMotion(), mouse: false },
  })

  drawn = []
  keyIndex = null
  candleSeries = null
  candleData = toCandleData(props.candles ?? [])
  if (candleData.length) {
    // Hollow up candles and filled down candles: direction reads without color.
    candleSeries = chart.addSeries(CandlestickSeries, {
      upColor: 'rgba(0,0,0,0)', downColor: color('down'), borderUpColor: color('up'), borderDownColor: color('down'),
      wickUpColor: color('up'), wickDownColor: color('down'), priceFormat: priceFormat('price'),
      priceLineVisible: true, lastValueVisible: true,
    })
    candleSeries.setData(candleData.map(c => ({ ...c, time: c.time as UTCTimestamp })))
  }

  // With candles on pane 0, the lines are laid out as if a price series came first.
  const units = props.lines.map(l => ({ unit: l.unit ?? 'price' }))
  const panes = assignPanes(candleData.length ? [{ unit: 'price' }, ...units] : units)
  const linePanes = candleData.length ? panes.slice(1) : panes

  props.lines.forEach((line, i) => {
    const data = toLineData(line.points)
    if (!data.length || !chart) return
    const pane = linePanes[i] ?? 0
    const unit = line.unit ?? 'price'
    const visible = !hidden.value.has(line.key)
    // Without candles the first line is the main series: it gets the dotted last-value price line.
    const main = i === 0 && !candleData.length
    const series: ISeriesApi<SeriesType> = chart.addSeries(LineSeries, {
      color: line.color, lineWidth: 2, priceFormat: priceFormat(unit), visible,
      priceLineVisible: main, priceLineStyle: LineStyle.Dotted, lastValueVisible: true, crosshairMarkerRadius: 3,
    }, pane)
    series.setData(data.map(d => ({ time: d.time as UTCTimestamp, value: d.value })))
    const all: ISeriesApi<SeriesType>[] = [series]
    const band = toBandData(line.points)
    for (const edge of [band.upper, band.lower]) {
      if (!edge.length) continue
      const b = chart.addSeries(LineSeries, {
        color: line.color + '99', lineWidth: 1, lineStyle: LineStyle.Dashed, priceFormat: priceFormat(unit), visible,
        priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false,
      }, pane)
      b.setData(edge.map(d => ({ time: d.time as UTCTimestamp, value: d.value })))
      all.push(b)
    }
    drawn.push({ line, data, series: all })
  })

  // Secondary panes take a quarter of the height each, at most half in total.
  const panesNow = chart.panes()
  if (panesNow.length > 1) {
    const total = el.clientHeight || 220
    const each = Math.max(50, Math.floor(Math.min(total * 0.25, (total * 0.5) / (panesNow.length - 1))))
    panesNow.slice(1).forEach(p => p.setHeight(each))
  }

  const times = [...drawn.flatMap(d => d.data.map(p => p.time)), ...candleData.map(c => c.time)]
  lastTime = times.length ? Math.max(...times) : 0
  summaryData.value = summarize(candleData.length
    ? candleData.map(c => ({ time: c.time, value: c.close, high: c.high, low: c.low }))
    : (drawn[0]?.data ?? []))
  chart.subscribeCrosshairMove(onCrosshair)
  chart.subscribeClick(onCrosshair)
  applyHorizon()
  updateLegend(null)
}

function toggle(key: string) {
  if (!toggleable.value) return
  const next = new Set(hidden.value)
  if (next.has(key)) next.delete(key)
  else next.add(key)
  hidden.value = next
  drawn.find(x => x.line.key === key)?.series.forEach(s => s.applyOptions({ visible: !next.has(key) }))
}

function onKey(e: KeyboardEvent) {
  if (!chart) return
  if (e.key === 'Escape') {
    keyIndex = null
    chart.clearCrosshairPosition()
    updateLegend(null)
    return
  }
  const p = primary()
  const i = stepIndex(e.key, keyIndex, p.data.length)
  if (i == null) return
  e.preventDefault()
  e.stopPropagation()
  keyIndex = i
  const pt = p.data[i]!
  const ts = chart.timeScale()
  const r = ts.getVisibleRange()
  if (r && (pt.time < (r.from as number) || pt.time > (r.to as number))) {
    const span = (r.to as number) - (r.from as number)
    const from = pt.time < (r.from as number) ? pt.time : pt.time - span
    ts.setVisibleRange({ from: from as UTCTimestamp, to: (from + span) as UTCTimestamp })
  }
  const series = candleSeries ?? drawn[0]?.series[0]
  if (series) chart.setCrosshairPosition(pt.value, pt.time as UTCTimestamp, series)
  updateLegend(pt.time)
  const l = legend.value
  announced.value = [l.date, l.change, l.ohlc, ...l.rows.filter(r => !hidden.value.has(r.key)).map(r => `${r.label} ${r.value}`)].filter(Boolean).join(', ')
}

function applyHorizon() {
  if (!chart || !lastTime) return
  const from = visibleFrom(horizon.value, lastTime)
  const first = Math.min(...drawn.map(d => d.data[0]?.time ?? Infinity), candleData[0]?.time ?? Infinity)
  if (from == null || from <= first) chart.timeScale().fitContent()
  else chart.timeScale().setVisibleRange({ from: from as UTCTimestamp, to: lastTime as UTCTimestamp })
  chart.priceScale('right').applyOptions({ autoScale: true })
}

function setHorizon(h: string) {
  horizon.value = h
  applyHorizon()
}

function fitAll() {
  horizon.value = 'ALL'
  chart?.timeScale().fitContent()
  chart?.panes().forEach((_, i) => chart?.priceScale('right', i).applyOptions({ autoScale: true }))
}

function destroy() {
  if (chart) {
    chart.unsubscribeCrosshairMove(onCrosshair)
    chart.unsubscribeClick(onCrosshair)
    chart.remove()
    chart = null
  }
}

watch(logScale, v => {
  chart?.priceScale('right', 0).applyOptions({ mode: v ? PriceScaleMode.Logarithmic : PriceScaleMode.Normal })
})
watch(() => [props.lines, props.candles, props.currency, locale.value, theme.value], () => nextTick(build), { deep: false })

onMounted(() => nextTick(build))
onBeforeUnmount(destroy)
</script>
