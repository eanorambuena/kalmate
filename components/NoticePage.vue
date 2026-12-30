<template>
  <div class="flex min-h-[calc(100dvh-3.75rem)] flex-col bg-earth xl:min-h-[calc(100dvh-4.5rem)]">
    <div class="paper flex flex-1 flex-col">
      <div class="mx-auto w-full max-w-[90rem] px-5 pt-6 xl:px-12 xl:pt-14"><slot /></div>
      <MountainChart class="mt-6 min-h-[12rem] flex-1" :prices="view.prices" :trend="view.trend" :ground="0.82" :top="0.05" :base="0.09" />
    </div>
  </div>
</template>

<script setup lang="ts">
import { sampleView } from '../utils/landingSample'

/** A page with one short message over the mountain: payment results and errors. */
const props = defineProps<{ scene: string }>()
const view = sampleView(props.scene, 63)
</script>
