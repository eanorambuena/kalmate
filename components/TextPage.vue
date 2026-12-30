<template>
  <div class="min-h-screen bg-sky">
    <Header />
    <main>
      <div class="paper">
        <div class="mx-auto px-5 pt-4 sm:px-8 xl:pt-10" :class="WIDTH">
          <slot name="above" />
          <h1 :id="titleId" class="text-balance text-[2.25rem] font-extrabold leading-[1.06] tracking-[-0.03em] text-ink sm:text-5xl xl:text-6xl">{{ title }}</h1>
          <p v-if="lead" class="mt-3 max-w-[56ch] text-lg leading-relaxed text-soft xl:text-xl">{{ lead }}</p>
        </div>
        <MountainChart class="mt-3 h-36 sm:h-44 xl:h-56" :prices="view.prices" :trend="view.trend" :ground="0.74" :top="0.08" :base="0.22" />
      </div>
      <div class="bg-earth">
        <div class="relative rounded-t-[1.75rem] bg-panel pb-16 pt-6 sm:pt-10 xl:pb-24">
          <div class="mx-auto px-5 sm:px-8" :class="WIDTH">
            <slot />
          </div>
        </div>
      </div>
    </main>
    <AppFooter />
  </div>
</template>

<script setup lang="ts">
import { sampleView } from '../utils/landingSample'

/** Pages that are read: about, contact, legal and the blog. `scene` picks which stretch of the mountain heads the page. */
const props = withDefaults(defineProps<{ title: string; lead?: string; titleId?: string; scene?: string }>(), { lead: '', titleId: undefined, scene: '' })
const WIDTH = 'max-w-[50rem]'
const view = computed(() => sampleView(props.scene))
</script>
