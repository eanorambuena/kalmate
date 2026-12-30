<template>
  <BaseEdge :path="path" :marker-end="markerEnd" :interaction-width="24" />
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { BaseEdge, getBezierPath, type EdgeProps } from '@vue-flow/core'
import { signalKind, signalPath } from '../../utils/pipeline/signal'

defineOptions({ inheritAttrs: false })

/** A wire that shows what travels on it: a raw price shakes, a filtered one runs calm. */
const props = defineProps<EdgeProps>()

const path = computed(() => signalPath(
  signalKind(props.sourceHandleId),
  { x: props.sourceX, y: props.sourceY },
  { x: props.targetX, y: props.targetY },
) ?? getBezierPath(props)[0])
</script>
