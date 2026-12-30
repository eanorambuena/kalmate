<template>
  <div class="node-card w-[450px]">
    <NodeHead :def="def" :data="data" @remove="removeNodes([id], true)" />
    <div class="mb-1 mt-2 flex flex-col gap-1.5">
      <NodePort v-for="inp in ports" :id="inp.id" :key="inp.id" side="left" :swatch="chart?.colorOf(inp.id)" :label="connected(inp.id) ?? nt.input(def.type, inp.id, inp.label)" />
    </div>
    <ChartResult ref="chart" :data="data" :label="label" />
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useVueFlow } from '@vue-flow/core'
import { nodeDefinitions } from '../../../utils/pipeline/nodeDefinitions'
import NodeHead from './NodeHead.vue'
import NodePort from './NodePort.vue'
import ChartResult from './ChartResult.vue'

/** Line and candle chart nodes. */
const props = withDefaults(defineProps<{ id: string; data?: Record<string, any> }>(), { data: () => ({}) })

const { removeNodes, edges } = useVueFlow()
const nt = useNodeText()
const def = computed(() => nodeDefinitions.find(n => n.type === props.data.type) ?? nodeDefinitions.find(n => n.type === 'chartOutput')!)
const label = computed(() => nt.displayLabel(props.data.label || def.value.label))
/** Inputs in use plus the next free one, so the card stays short. */
const ports = computed(() => {
  const used = new Set(edges.value.filter(e => e.target === props.id).map(e => e.targetHandle))
  const free = def.value.inputs.find(p => !used.has(p.id))
  return def.value.inputs.filter(p => used.has(p.id) || p === free)
})
const chart = ref<InstanceType<typeof ChartResult> | null>(null)
/** Name of the series plugged into a port, once it has drawn. */
const connected = (port: string) => chart.value?.lines.find(l => l.key === port)?.label ?? null
</script>
