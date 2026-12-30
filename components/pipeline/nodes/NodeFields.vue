<template>
  <div class="space-y-2">
    <template v-for="p in def.params ?? []" :key="p.key">
      <fieldset v-if="p.kind === 'select' && isShort(p)" class="min-w-0">
        <legend class="mb-1 text-[0.8125rem] text-mute">{{ nt.field(def.type, p.key) }}</legend>
        <div class="flex gap-1 rounded-xl bg-raised p-1" :class="stacked && hasWords(p) && 'flex-col'">
          <button
            v-for="o in p.options" :key="o.value"
            type="button"
            class="nodrag min-h-[2.25rem] min-w-0 flex-1 truncate rounded-lg px-2 text-[0.8125rem] font-semibold transition-colors"
            :class="data[p.key] === o.value ? 'bg-primary text-onprimary' : 'text-ink hover:bg-panel'"
            :aria-pressed="data[p.key] === o.value"
            @click="data[p.key] = o.value"
          >{{ nt.option(def.type, o.value, o.label) }}</button>
        </div>
      </fieldset>
      <label v-else class="block text-[0.8125rem] text-mute">
        {{ nt.field(def.type, p.key) }}
        <select v-if="p.kind === 'select'" v-model="data[p.key]" class="nodrag field mt-1">
          <option v-for="o in p.options ?? []" :key="o.value" :value="o.value">{{ nt.option(def.type, o.value, o.label) }}</option>
        </select>
        <input v-else-if="p.kind === 'number'" v-model.number="data[p.key]" type="number" :min="p.min" :max="p.max" :step="p.step ?? 'any'" class="nodrag field mt-1">
        <input v-else-if="p.kind === 'date'" v-model="data[p.key]" type="date" class="nodrag field mt-1">
        <input v-else v-model="data[p.key]" type="text" :placeholder="p.placeholder" class="nodrag field mt-1">
      </label>
    </template>

    <!-- Currency pair: from and to -->
    <template v-if="def.type === 'currencyInput'">
      <label v-for="side in (['from', 'to'] as const)" :key="side" class="block text-[0.8125rem] text-mute">
        {{ $t(`node.${side}`) }}
        <select v-model="data[side]" class="nodrag field mt-1">
          <option v-for="c in currencies" :key="c.code" :value="c.code">{{ c.code }} · {{ nt.currencyName(c.code) }}</option>
        </select>
      </label>
    </template>
  </div>
</template>

<script setup lang="ts">
import { currencies } from '../../../utils/pipeline/nodeDefinitions'
import type { NodeDefinition } from '../../../utils/pipeline/types'

/** The settings of a node, shared by the canvas card and the phone list. */
defineProps<{ def: NodeDefinition; data: Record<string, any>; /** Narrow cards put worded choices one below the other. */ stacked?: boolean }>()
const nt = useNodeText()

type Param = NonNullable<NodeDefinition['params']>[number]
const hasWords = (p: Param) => (p.options ?? []).some(o => o.label.length > 3)
/** A few short choices show at once; the rest go in a menu. */
const isShort = (p: Param) =>
  (p.options?.length ?? 0) <= 6 && (p.options ?? []).every(o => o.label.length <= 10)
</script>
