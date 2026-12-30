<template>
  <ol data-testid="pipeline-steps">
    <li v-for="(node, i) in ordered" :key="node.id">
      <ul v-if="i > 0" class="ml-8 min-h-[0.75rem]" :aria-label="$t('editor.receivesList')">
        <li v-for="wire in wiresInto(node, ordered[i - 1]!.id)" :key="wire.id" class="flex min-h-[2rem] items-stretch gap-4">
          <svg class="w-4 flex-none overflow-visible text-ridge" viewBox="0 0 16 32" preserveAspectRatio="none" aria-hidden="true">
            <path :d="WIRE[wire.kind]" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round" vector-effect="non-scaling-stroke" />
          </svg>
          <span class="self-center py-1 text-[0.8125rem] leading-snug text-accent">{{ wire.text }}</span>
        </li>
      </ul>
      <PipelineStep :node="node" :nodes="nodes" :edges="edges" @receive="(port, source) => emit('receive', node.id, port, source)" @remove="emit('remove', node.id)" />
    </li>
  </ol>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { GraphEdge, GraphNode } from '../../utils/pipeline/graph'
import { flowOrder } from '../../utils/pipeline/order'
import { signalKind } from '../../utils/pipeline/signal'
import PipelineStep from './PipelineStep.vue'

/** The pipeline as a list for phones: the data flows down, and each wire says what travels on it. */
type StepNode = GraphNode & { data: Record<string, any> }
const props = defineProps<{ nodes: StepNode[]; edges: GraphEdge[] }>()
const emit = defineEmits<{ receive: [node: string, port: string, source: string]; remove: [node: string] }>()

const WIRE = {
  plain: 'M8 0V32',
  raw: 'M8 0V3L14 6 2 10 15 14 1 18 14 22 3 26 8 29V32',
  calm: 'M8 0C12 6 12 10 8 16S4 26 8 32',
}

const { t } = useI18n()
const nt = useNodeText()
const ordered = computed(() => flowOrder(props.nodes, props.edges))

function wiresInto(node: StepNode, above: string) {
  return props.edges.filter(e => e.target === node.id).map((e) => {
    const source = props.nodes.find(n => n.id === e.source)
    const kind = signalKind(e.sourceHandle)
    const output = nt.output(source?.data.type ?? '', e.sourceHandle ?? '')
    const text = kind === 'raw' ? t('editor.wireRaw', { output }) : kind === 'calm' ? t('editor.wireCalm', { output }) : output
    return {
      id: e.id ?? `${e.source}-${e.targetHandle}`,
      kind,
      // The step right above needs no name; any other source does.
      text: e.source === above || !source ? text : t('editor.wireFrom', { text, node: nt.displayLabel(source.data.label ?? '') }),
    }
  })
}
</script>
