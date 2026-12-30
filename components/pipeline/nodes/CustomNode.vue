<template>
  <div class="node-card w-[250px]">
    <NodeHead :def="def" :data="data" @remove="removeNodes([id], true)" />
    <NodeResult class="mt-1.5" :data="data" />
    <NodeFields class="mt-2.5" :def="def" :data="data" stacked />

    <!-- Ports: inputs on the left, outputs on the right. Weighted Average rows are its inputs and weights. -->
    <div class="mt-2.5 flex items-start justify-between gap-2">
      <div class="flex min-w-0 flex-col gap-1.5">
        <template v-if="def.type === 'portfolioInput'">
          <NodePort v-for="(weight, idx) in data.weights" :id="`in${idx}`" :key="'in-' + idx" side="left" :label="$t('node.inShort', { n: Number(idx) + 1 })">
            <input
              v-model.number="data.weights[idx]"
              type="number"
              step="0.1"
              min="0"
              :title="$t('node.weightOf', { n: Number(idx) + 1 })"
              :aria-label="$t('node.weightOf', { n: Number(idx) + 1 })"
              class="nodrag h-8 w-16 rounded-lg border-2 border-line bg-sky px-2 text-sm font-semibold text-ink outline-none focus:border-accent"
            >
          </NodePort>
          <button type="button" class="nodrag text-left text-[0.8125rem] font-semibold text-accent hover:underline" @click="addWeight">+ {{ $t('node.addInput') }}</button>
        </template>
        <NodePort v-for="inp in def.inputs" v-else :id="inp.id" :key="'in-' + inp.id" side="left" :label="nt.input(def.type, inp.id, inp.label)" />
      </div>
      <div class="flex flex-shrink-0 flex-col items-end gap-1.5">
        <NodePort v-for="out in def.outputs" :id="out.id" :key="'out-' + out.id" side="right" :label="nt.output(def.type, out.id, out.label)" />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useVueFlow } from '@vue-flow/core'
import { nodeDefinitions } from '../../../utils/pipeline/nodeDefinitions'
import NodeHead from './NodeHead.vue'
import NodeFields from './NodeFields.vue'
import NodeResult from './NodeResult.vue'
import NodePort from './NodePort.vue'

const props = withDefaults(defineProps<{ id: string; data?: Record<string, any> }>(), { data: () => ({}) })

const { removeNodes } = useVueFlow()
const nt = useNodeText()
const def = computed(() => nodeDefinitions.find(n => n.type === props.data.type) || nodeDefinitions[0]!)

function addWeight() {
  if (Array.isArray(props.data.weights)) props.data.weights.push(1)
}

if (def.value.type === 'portfolioInput' && !Array.isArray(props.data.weights)) {
  props.data.weights = [1, 1]
}
</script>
