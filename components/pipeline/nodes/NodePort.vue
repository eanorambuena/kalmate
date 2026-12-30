<template>
  <div class="flex min-h-[1.25rem] items-center gap-1.5 text-[0.8125rem] leading-tight text-soft" :class="side === 'left' ? '' : 'text-right'">
    <!-- Two overlapping handles, so a wire can be started from either end. -->
    <span class="absolute h-0 w-0" :class="side === 'left' ? '-left-px' : '-right-px'">
      <Handle :id="id" :type="side === 'left' ? 'target' : 'source'" :position="position" class="port" :style="PLACE" />
      <Handle :id="`${side}:${id}`" :type="side === 'left' ? 'source' : 'target'" :position="position" class="port !opacity-0" :style="PLACE" />
    </span>
    <span v-if="swatch" class="h-2.5 w-2.5 flex-none rounded-sm" :style="{ backgroundColor: swatch }" />
    <span class="min-w-0 break-words">{{ label }}</span>
    <slot />
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { Handle, Position } from '@vue-flow/core'

/** A labeled input (left) or output (right) with its connection point on the card's edge. */
const props = defineProps<{ id: string; side: 'left' | 'right'; label: string; swatch?: string }>()
const position = computed(() => (props.side === 'left' ? Position.Left : Position.Right))
const PLACE = { position: 'absolute', left: '0', top: '0', transform: 'translate(-50%, -50%)' } as const
</script>
