<template>
  <div class="group relative w-[360px] bg-panel border border-line rounded-xl p-3 cursor-grab active:cursor-grabbing">
    <button
      type="button"
      class="nodrag absolute top-1.5 right-1.5 z-10 w-4 h-4 flex items-center justify-center rounded text-mute hover:text-ink hover:bg-line text-xs leading-none opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity"
      :title="$t('node.remove')"
      :aria-label="$t('node.remove')"
      @click.stop="removeSelf"
    >×</button>

    <div class="flex items-center gap-2 mb-1.5 pr-5">
      <div class="w-2 h-2 rounded-full flex-shrink-0" :style="{ backgroundColor: 'var(--node-output)' }" />
      <span class="text-[10px] font-bold text-mute uppercase tracking-wider">{{ $t('node.output') }}</span>
    </div>
    <p v-if="!editing" class="nodrag text-ink text-xs font-medium mb-2 cursor-pointer hover:text-accent truncate" :title="displayLabel" @click="startEdit">{{ displayLabel }}</p>
    <input
      v-else
      ref="inputEl"
      v-model="editLabel"
      class="nodrag bg-raised border border-line rounded px-1 py-0.5 text-xs text-ink w-full mb-2 outline-none"
      @blur="saveLabel"
      @keydown.enter="saveLabel"
      @keydown.escape="cancelLabel"
    />

    <PipelineChart
      v-if="candles.length"
      :lines="overlays"
      :candles="candles"
      height="230px"
      initial-horizon="6M"
      :aria-label="$t('node.candleAria', { label: displayLabel })"
    >
      <template #actions>
        <button
          type="button"
          class="nodrag px-1.5 py-0.5 rounded text-[10px] font-medium text-mute hover:text-ink"
          :title="$t('node.fullscreen')"
          :aria-label="$t('node.expand')"
          @click="expanded = true"
        >⤢</button>
      </template>
    </PipelineChart>
    <div v-else class="h-[120px] flex items-center justify-center text-center text-mute text-[10px] px-2">
      {{ engineError(result) || $t('node.candleEmpty') }}
    </div>

    <ChartExpand :open="expanded" :title="displayLabel" :lines="overlays" :candles="candles" initial-horizon="6M" @close="expanded = false" />

    <div class="flex flex-col gap-1 mt-2">
      <div v-for="inp in inputs" :key="inp.id" class="flex items-center gap-1 relative pl-3">
        <Handle type="target" :position="Position.Left" :id="inp.id" class="w-2 h-2 !bg-primary !border-0" :style="{ position: 'absolute', left: '0px', top: '50%' }" />
        <Handle type="source" :position="Position.Left" :id="'left:' + inp.id" class="w-2 h-2 !bg-primary !border-0 !opacity-0" :style="{ position: 'absolute', left: '0px', top: '50%' }" />
        <span v-if="OVERLAY_COLORS[inp.id]" class="w-2 h-2 rounded-sm" :style="{ backgroundColor: OVERLAY_COLORS[inp.id] }" />
        <span class="text-[9px] text-mute">{{ overlays.find(o => o.key === inp.id)?.label ?? nt.input('candleChart', inp.id, inp.label) }}</span>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { Handle, Position, useVueFlow } from '@vue-flow/core'
import { computed, ref, nextTick } from 'vue'
import { nodeDefinitions } from '../../../utils/pipeline/nodeDefinitions'
import PipelineChart, { type ChartLine } from '../PipelineChart.vue'
import type { ColorName } from '../../../utils/palette'
import ChartExpand from '../ChartExpand.vue'

const props = defineProps({
  id: { type: String, required: true },
  data: { type: Object, default: () => ({}) },
})

const engineError = useEngineError()
const { removeNodes } = useVueFlow()
const nt = useNodeText()
const { t } = useI18n()
const { color: themeColor } = useTheme()

const def = nodeDefinitions.find(n => n.type === 'candleChart')
const inputs = def?.inputs ?? []

const result = computed<any>(() => props.data?.result)
const displayLabel = computed(() => nt.displayLabel(props.data?.label || 'Candle Chart'))

const editing = ref(false)
const editLabel = ref('')
const inputEl = ref<HTMLInputElement>()
const expanded = ref(false)

function startEdit() {
  editLabel.value = displayLabel.value
  editing.value = true
  nextTick(() => inputEl.value?.focus())
}

function saveLabel() {
  const next = editLabel.value.trim()
  // Unchanged text keeps the stored default label, so it stays translatable.
  if (next && next !== displayLabel.value) props.data.label = next
  editing.value = false
}

function cancelLabel() {
  editing.value = false
}

function removeSelf() {
  removeNodes([props.id], true)
}

const OVERLAY_COLORS: Record<string, ColorName> = { overlayA: 's2', overlayB: 's4', overlayC: 's6' }

const candles = computed(() => (Array.isArray(result.value?.candleSeries) ? result.value.candleSeries : []))

const overlays = computed<ChartLine[]>(() => {
  const raw = Array.isArray(result.value?.overlays) ? result.value.overlays : []
  return raw
    .filter((o: any) => Array.isArray(o?.points) && o.points.length)
    .map((o: any, k: number) => ({
      key: String(o.handle ?? k),
      label: nt.displayLabel(String(o.label ?? o.handle ?? t('node.overlayN', { n: k + 1 }))),
      unit: o.unit ?? 'price',
      color: themeColor(OVERLAY_COLORS[o.handle] ?? 's5'),
      points: o.points,
    }))
})
</script>
