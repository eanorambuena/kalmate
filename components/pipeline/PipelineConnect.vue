<template>
  <form
    id="keyboard-connect"
    class="space-y-3 rounded-2xl border border-line bg-panel p-4 shadow-xl"
    :aria-label="$t('editor.connectTitle')"
    data-testid="connect-panel"
    @submit.prevent="submit"
    @keydown.esc.stop="emit('close')"
  >
    <label class="block text-[0.8125rem] text-mute">
      {{ $t('editor.connectFrom') }}
      <select ref="fromEl" v-model="from" data-testid="connect-from" class="field mt-1">
        <option v-for="p in ports.outputs" :key="portKey(p)" :value="portKey(p)">{{ portText(p, 'out') }}</option>
      </select>
    </label>
    <label class="block text-[0.8125rem] text-mute">
      {{ $t('editor.connectTo') }}
      <select v-model="to" data-testid="connect-to" class="field mt-1">
        <option v-for="p in ports.inputs" :key="portKey(p)" :value="portKey(p)">{{ portText(p, 'in') }}</option>
      </select>
    </label>
    <p v-if="outcome" class="text-sm" :class="outcome === 'done' ? 'text-up' : 'text-down'" role="status" data-testid="connect-message">{{ $t(outcome === 'done' ? 'editor.connectDone' : 'editor.connectInvalid') }}</p>
    <div class="flex gap-2">
      <button type="button" class="btn-line min-h-[2.75rem] flex-1" @click="emit('close')">{{ $t('common.close') }}</button>
      <button type="submit" data-testid="connect-submit" class="btn-primary min-h-[2.75rem] flex-1">{{ $t('editor.connect') }}</button>
    </div>
  </form>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { nodeDefinitions } from '../../utils/pipeline/nodeDefinitions'
import { listPorts, portKey, type PortRef } from '../../utils/pipeline/ports'
import type { Connection, GraphNode } from '../../utils/pipeline/graph'

/** Connects two nodes by choosing an output and an input, with no dragging. */
const props = defineProps<{ nodes: GraphNode[]; connect: (conn: Connection) => boolean }>()
const emit = defineEmits<{ close: [] }>()

const nt = useNodeText()
const ports = computed(() => listPorts(props.nodes, nodeDefinitions))
const from = ref('')
const to = ref('')
const outcome = ref<'' | 'done' | 'invalid'>('')
const fromEl = ref<HTMLSelectElement | null>(null)

function portText(p: PortRef, dir: 'in' | 'out') {
  const port = dir === 'out' ? nt.output(p.type, p.portId, p.portLabel) : nt.input(p.type, p.portId, p.portLabel)
  return `${nt.displayLabel(p.label)} · ${port}`
}

onMounted(() => {
  const firstOut = ports.value.outputs[0]
  const firstIn = ports.value.inputs.find(p => p.nodeId !== firstOut?.nodeId) ?? ports.value.inputs[0]
  from.value = firstOut ? portKey(firstOut) : ''
  to.value = firstIn ? portKey(firstIn) : ''
  fromEl.value?.focus()
})

function submit() {
  const [source, sourceHandle] = from.value.split('::')
  const [target, targetHandle] = to.value.split('::')
  if (!source || !target) return
  outcome.value = props.connect({ source, target, sourceHandle, targetHandle }) ? 'done' : 'invalid'
}
</script>
