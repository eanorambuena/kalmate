<template>
  <Teleport to="body">
    <div
      v-if="open"
      class="fixed inset-0 z-[100] bg-deep/80 flex items-center justify-center p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      :aria-label="title"
      @click.self="emit('close')"
    >
      <div class="flex h-[88dvh] w-full max-w-6xl flex-col gap-2 rounded-[1.5rem] bg-panel p-4 sm:p-6">
        <div class="flex items-center gap-2">
          <h2 class="flex-1 truncate text-xl font-extrabold text-ink">{{ title }}</h2>
          <span class="hidden text-sm text-mute lg:inline">{{ $t('chart.help') }}</span>
          <button
            ref="closeBtn"
            type="button"
            class="icon-btn"
            :aria-label="$t('common.close')"
            @click="emit('close')"
          ><X class="h-5 w-5" aria-hidden="true" /></button>
        </div>
        <PipelineChart :lines="lines" :candles="candles" height="calc(88dvh - 150px)" :initial-horizon="initialHorizon" :aria-label="title" size="full" />
      </div>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { X } from '@lucide/vue'
import { ref, watch, nextTick, onBeforeUnmount } from 'vue'
import PipelineChart, { type ChartLine } from './PipelineChart.vue'

const props = withDefaults(defineProps<{
  open: boolean
  title: string
  lines: ChartLine[]
  candles?: { timestamp: number; open: number; high: number; low: number; close: number }[] | null
  initialHorizon?: string
}>(), { candles: null, initialHorizon: '1Y' })

const emit = defineEmits<{ close: [] }>()
const closeBtn = ref<HTMLButtonElement>()

function onKey(e: KeyboardEvent) {
  if (e.key === 'Escape') {
    e.stopPropagation()
    emit('close')
  }
}

watch(() => props.open, (v) => {
  if (v) {
    window.addEventListener('keydown', onKey, true)
    nextTick(() => closeBtn.value?.focus())
  } else {
    window.removeEventListener('keydown', onKey, true)
  }
})

onBeforeUnmount(() => window.removeEventListener('keydown', onKey, true))
</script>
