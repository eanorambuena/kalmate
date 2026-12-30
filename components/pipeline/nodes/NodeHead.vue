<template>
  <div class="relative pr-9">
    <p class="flex items-center gap-2 text-[0.8125rem] leading-tight text-mute">
      {{ $t('editor.groups.' + def.category) }}
      <span v-if="def.pro" class="rounded-md bg-primary px-1.5 py-0.5 text-[0.6875rem] font-bold leading-none text-onprimary">{{ $t('pro.badge') }}</span>
    </p>
    <button
      v-if="!editing"
      type="button"
      class="nodrag block max-w-full truncate text-left text-[1.0625rem] font-bold leading-snug text-ink underline-offset-4 hover:underline"
      :title="$t('node.rename')"
      @click="startEdit"
    >{{ label }}</button>
    <input
      v-else
      ref="inputEl"
      v-model="draft"
      class="nodrag w-full rounded-lg border-2 border-line bg-sky px-2 py-0.5 text-base font-bold text-ink outline-none focus:border-accent"
      :aria-label="$t('node.rename')"
      @blur="save"
      @keydown.enter="save"
      @keydown.escape="editing = false"
    >
    <button
      type="button"
      class="nodrag absolute -right-1.5 -top-1.5 flex h-8 w-8 items-center justify-center rounded-lg text-mute hover:bg-raised hover:text-ink"
      :title="$t('node.remove')"
      :aria-label="$t('node.remove')"
      @click.stop="emit('remove')"
    ><X class="h-4 w-4" aria-hidden="true" /></button>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import { X } from '@lucide/vue'
import type { NodeDefinition } from '../../../utils/pipeline/types'

/** Category, name (click to rename) and remove button, shared by every node card. */
const props = defineProps<{ def: NodeDefinition; data: Record<string, any> }>()
const emit = defineEmits<{ remove: [] }>()

const nt = useNodeText()
const label = computed(() => nt.displayLabel(props.data.label || props.def.label))
const editing = ref(false)
const draft = ref('')
const inputEl = ref<HTMLInputElement>()

function startEdit() {
  draft.value = label.value
  editing.value = true
  nextTick(() => inputEl.value?.focus())
}

function save() {
  const next = draft.value.trim()
  // Unchanged text keeps the stored default label, so it stays translatable.
  if (next && next !== label.value) props.data.label = next
  editing.value = false
}
</script>
