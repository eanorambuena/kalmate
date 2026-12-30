<template>
  <article class="overflow-hidden rounded-[1.25rem] border border-line bg-panel" data-testid="pipeline-step" :data-type="def.type">
    <div class="flex items-center gap-3 px-4 py-2.5">
      <button type="button" class="min-w-0 flex-1 text-left" :aria-expanded="open" :aria-controls="`step-${node.id}`" @click="open = !open">
        <span class="block text-[0.8125rem] leading-tight text-mute">{{ $t('editor.groups.' + def.category) }}</span>
        <span class="flex items-center gap-1 text-[1.0625rem] font-bold leading-snug text-ink">
          <span class="truncate">{{ label }}</span>
          <ChevronDown class="h-4 w-4 flex-none text-mute transition-transform" :class="open && 'rotate-180'" aria-hidden="true" />
        </span>
        <span v-if="summary && !open" class="block truncate text-[0.8125rem] text-mute">{{ summary }}</span>
      </button>
      <input
        v-if="def.type === 'symbolInput'"
        v-model="node.data.symbol"
        type="text"
        autocapitalize="characters"
        autocomplete="off"
        spellcheck="false"
        class="field w-32 text-center font-bold uppercase"
        :aria-label="nt.field('symbolInput', 'symbol')"
      >
      <NodeResult v-else-if="!isChart" class="max-w-[58%] text-right" :data="node.data" />
    </div>
    <div v-if="open" :id="`step-${node.id}`" class="space-y-3 border-t border-line px-4 py-3">
      <NodeFields v-if="def.type !== 'symbolInput'" :def="def" :data="node.data" />
      <label v-for="port in inputs" :key="port.portId" class="block text-[0.8125rem] text-mute">
        {{ $t('editor.receives', { port: nt.input(def.type, port.portId, port.portLabel) }) }}
        <select class="field mt-1" :value="sourceOf(port.portId)" @change="emit('receive', port.portId, ($event.target as HTMLSelectElement).value)">
          <option value="">{{ $t('editor.nothing') }}</option>
          <option v-for="o in optionsFor(port.portId)" :key="portKey(o)" :value="portKey(o)">{{ nt.displayLabel(o.label) }} · {{ nt.output(o.type, o.portId, o.portLabel) }}</option>
        </select>
      </label>
      <button type="button" class="flex min-h-[2.75rem] items-center gap-2 text-[0.9375rem] font-semibold text-down" @click="emit('remove')">
        <Trash2 class="h-4 w-4" aria-hidden="true" />{{ $t('node.remove') }}
      </button>
    </div>
    <ChartResult v-if="isChart" class="px-3 pb-3" :data="node.data" :label="label" :lifted="!open" />
  </article>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { ChevronDown, Trash2 } from '@lucide/vue'
import { nodeDefinitions } from '../../utils/pipeline/nodeDefinitions'
import { connectionAllowed, type GraphEdge, type GraphNode } from '../../utils/pipeline/graph'
import { listPorts, portKey } from '../../utils/pipeline/ports'
import ChartResult from './nodes/ChartResult.vue'
import NodeFields from './nodes/NodeFields.vue'
import NodeResult from './nodes/NodeResult.vue'

/** One node of the phone list: its result at a glance, its settings and where its data comes from on tap. */
const props = defineProps<{ node: GraphNode & { data: Record<string, any> }; nodes: GraphNode[]; edges: GraphEdge[] }>()
const emit = defineEmits<{ receive: [port: string, source: string]; remove: [] }>()

const nt = useNodeText()
const open = ref(false)
const def = computed(() => nodeDefinitions.find(d => d.type === props.node.data.type) ?? nodeDefinitions[0]!)
const isChart = computed(() => def.value.type === 'chartOutput' || def.value.type === 'candleChart')
const label = computed(() => nt.displayLabel(props.node.data.label || def.value.label))
const inputs = computed(() => listPorts([props.node], nodeDefinitions).inputs)
const outputs = computed(() => listPorts(props.nodes, nodeDefinitions).outputs)

/** The current settings in one line, e.g. "Smoothing: Balanced". */
const summary = computed(() => {
  if (def.value.type === 'currencyInput') return `${props.node.data.from} → ${props.node.data.to}`
  if (def.value.type === 'symbolInput') return ''
  return (def.value.params ?? [])
    .filter(p => props.node.data[p.key] !== undefined && props.node.data[p.key] !== '')
    .map(p => {
      const option = p.options?.find(o => o.value === props.node.data[p.key])
      return `${nt.field(def.value.type, p.key)}: ${option ? nt.option(def.value.type, option.value, option.label) : props.node.data[p.key]}`
    })
    .join(' · ')
})

const sourceOf = (port: string) => {
  const edge = props.edges.find(e => e.target === props.node.id && e.targetHandle === port)
  return edge ? portKey({ nodeId: edge.source, portId: edge.sourceHandle ?? '' }) : ''
}
const optionsFor = (port: string) =>
  outputs.value.filter(o => connectionAllowed({ source: o.nodeId, sourceHandle: o.portId, target: props.node.id, targetHandle: port }, props.nodes))
</script>
