<template>
  <div>
    <template v-if="hasData">
      <div v-if="mountain && view === 'mountain'">
        <div class="relative mb-1 flex justify-end" :class="lifted && '-mt-11'">
          <button type="button" class="nodrag min-h-[2rem] rounded-lg px-2 text-[0.8125rem] font-semibold text-mute hover:bg-raised hover:text-ink" data-testid="chart-as-lines" @click="view = 'lines'">{{ $t('node.asLines') }}</button>
          <button type="button" class="nodrag flex h-8 w-8 items-center justify-center rounded-lg text-mute hover:bg-raised hover:text-ink" :title="$t('node.fullscreen')" :aria-label="$t('node.expand')" @click="expanded = true"><Maximize2 class="h-4 w-4" aria-hidden="true" /></button>
        </div>
        <div class="overflow-hidden rounded-2xl bg-earth" data-testid="chart-mountain">
          <MountainChart
            v-model:active="active"
            class="nodrag nopan h-56 bg-raised"
            :prices="mountain.prices.slice(-SHOWN)"
            :trend="mountain.trends.slice(-SHOWN)"
            :label="$t('node.mountainAria', { price: mountain.price.label, trend: mountain.trend.label })"
            interactive
          />
          <dl class="flex justify-between gap-3 px-4 pb-3 pt-1 text-sm text-cream">
            <div class="min-w-0"><dt class="truncate text-[0.8125rem] text-dust">{{ $t('node.price') }}</dt><dd class="font-bold tabular-nums">{{ valueAt(mountain.prices) }}</dd></div>
            <div v-if="day" class="self-end text-[0.8125rem] text-dust">{{ day }}</div>
            <div class="min-w-0 text-right"><dt class="truncate text-[0.8125rem] text-dust">{{ $t('node.trend') }}</dt><dd class="font-bold tabular-nums text-glow">{{ valueAt(mountain.trends) }}</dd></div>
          </dl>
        </div>
      </div>
      <PipelineChart
        v-else
        :lines="lines"
        :candles="isCandles ? candles : null"
        height="230px"
        :initial-horizon="isCandles ? '6M' : '1Y'"
        :aria-label="isCandles ? $t('node.candleAria', { label }) : $t('node.chartAria', { label, n: lines.length })"
      >
        <template #actions>
          <button v-if="mountain" type="button" class="nodrag rounded px-1.5 py-0.5 text-[0.8125rem] font-semibold text-mute hover:text-ink" data-testid="chart-as-mountain" @click="view = 'mountain'">{{ $t('node.asMountain') }}</button>
          <button type="button" class="nodrag flex h-7 w-7 items-center justify-center rounded text-mute hover:text-ink" :title="$t('node.fullscreen')" :aria-label="$t('node.expand')" @click="expanded = true"><Maximize2 class="h-3.5 w-3.5" aria-hidden="true" /></button>
        </template>
      </PipelineChart>
    </template>
    <p v-else class="flex h-[7.5rem] items-center justify-center px-2 text-center text-sm text-mute">
      {{ engineError(result) || $t(isCandles ? 'node.candleEmpty' : 'node.chartEmpty') }}
    </p>
    <ChartExpand :open="expanded" :title="label" :lines="lines" :candles="isCandles ? candles : null" :initial-horizon="isCandles ? '6M' : '1Y'" @close="expanded = false" />
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { Maximize2 } from '@lucide/vue'
import type { ColorName } from '../../../utils/palette'
import { fmtDate, fmtFixed } from '../../../utils/format'
import { mountainFromLines } from '../../../utils/pipeline/mountainLines'
import PipelineChart, { type ChartLine } from '../PipelineChart.vue'
import ChartExpand from '../ChartExpand.vue'

/** What a chart or candle node draws, shared by the canvas card and the phone list. */
const props = defineProps<{ data: Record<string, any>; label: string; /** Puts the mountain's buttons beside the title above. */ lifted?: boolean }>()

const COLORS: Record<string, ColorName> = { mainSeries: 's1', overlayA: 's2', overlayB: 's3', overlayC: 's4' }
/** About six months of sessions: days stay readable in a small drawing. */
const SHOWN = 126

const { t, locale } = useI18n()
const { color } = useTheme()
const engineError = useEngineError()
const nt = useNodeText()

const isCandles = computed(() => props.data.type === 'candleChart')
const result = computed<any>(() => props.data.result)
const candles = computed(() => (Array.isArray(result.value?.candleSeries) ? result.value.candleSeries : []))
const lines = computed<ChartLine[]>(() => {
  const raw = isCandles.value ? result.value?.overlays : result.value?.series
  if (!Array.isArray(raw)) return []
  return raw
    .filter((s: any) => Array.isArray(s?.points) && s.points.length)
    .map((s: any, i: number) => ({
      key: String(s.handle ?? i),
      label: nt.displayLabel(String(s.label ?? s.handle ?? t(isCandles.value ? 'node.overlayN' : 'node.seriesN', { n: i + 1 }))),
      unit: s.unit ?? 'price',
      color: color(COLORS[s.handle] ?? 's5'),
      points: s.points,
    }))
})
const hasData = computed(() => (isCandles.value ? candles.value.length : lines.value.length) > 0)
const mountain = computed(() => (isCandles.value ? null : mountainFromLines(lines.value)))

const expanded = ref(false)
const view = ref<'mountain' | 'lines'>('mountain')
const active = ref<number | null>(null)
watch(mountain, () => { active.value = null })

const valueAt = (values: number[]) => fmtFixed(active.value === null ? values[values.length - 1] : values.slice(-SHOWN)[active.value], locale.value, 2)
const day = computed(() => (active.value === null || !mountain.value ? '' : fmtDate(mountain.value.timestamps.slice(-SHOWN)[active.value]!, locale.value, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })))

defineExpose({ lines, colorOf: (port: string) => (COLORS[port] ? color(COLORS[port]!) : undefined) })
</script>
