<template>
  <div class="flex min-h-[calc(100dvh-8.25rem)] flex-col bg-earth xl:min-h-[calc(100dvh-4.5rem)]" data-testid="sign-in-prompt">
    <div class="paper relative flex flex-1 flex-col">
      <div class="relative z-10 px-5 pt-1 xl:px-12 xl:pt-5">
        <h1 class="text-balance text-[2.125rem] font-extrabold leading-[1.08] tracking-[-0.025em] text-ink sm:text-5xl xl:text-6xl">{{ title }}</h1>
        <p class="mt-1.5 max-w-[60ch] text-base leading-normal text-soft xl:mt-2 xl:text-xl">{{ intro }}</p>
        <div class="mt-3 xl:mt-6">
          <span class="rounded-md bg-mute px-2 py-0.5 text-sm font-bold text-sky">{{ $t('account.example') }}</span>
          <slot name="example" />
        </div>
      </div>
      <MountainChart class="min-h-[10rem] flex-1 xl:min-h-[20rem]" :prices="prices" :trend="trend" :level="level" :ground="0.8" :top="level ? 0.12 : 0.06" :base="0.12">
        <template v-if="level" #default="{ mountain }">
          <span class="absolute left-5 -translate-y-full rounded-t-lg bg-up px-3 py-1 text-[0.9375rem] font-bold text-sky xl:left-12" :style="{ top: `${(mountain.levelY ?? 0) / SIZE * 100}%` }"><slot name="level" /></span>
        </template>
      </MountainChart>
    </div>
    <section class="px-5 pb-6 pt-2 text-cream xl:grid xl:grid-cols-[1fr_auto] xl:items-end xl:gap-x-16 xl:px-12 xl:pb-10 xl:pt-4">
      <div>
        <slot name="below" />
        <h2 class="mt-1 max-w-[24ch] text-balance text-2xl font-extrabold leading-tight tracking-[-0.02em] xl:text-3xl">{{ prompt }}</h2>
        <p class="mt-1.5 max-w-[52ch] text-base text-dust">{{ $t('account.promptBody') }}</p>
      </div>
      <NuxtLink :to="{ path: '/login', query: { next: route.fullPath } }" class="btn-earth mt-4 w-full xl:w-auto xl:px-8">{{ $t('account.promptAction') }}</NuxtLink>
    </section>
  </div>
</template>

<script setup lang="ts">
import { SAMPLE } from '../utils/landingSample'
import { SIZE } from '../utils/mountain'
import { localTrendFilter } from '../utils/kalman'

/** What a page that needs an account shows before signing in: an example of it with real prices, and the way in. */
defineProps<{ title: string; intro: string; prompt: string; level?: number }>()
const route = useRoute()

const SHOWN = 63
const prices = SAMPLE.prices.slice(-SHOWN)
const trend = localTrendFilter(SAMPLE.prices).smoothed.slice(-SHOWN)
</script>
