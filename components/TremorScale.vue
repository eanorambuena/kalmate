<template>
  <div role="img" :aria-label="$t('tremor.scaleAria', { times: timesText, level: $t(`tremor.level.${level}`) })" data-testid="tremor-scale">
    <svg class="block h-8 w-full overflow-visible" viewBox="0 0 1000 32" preserveAspectRatio="none" aria-hidden="true">
      <path :d="trace.rest" class="rest" stroke-width="2" />
      <path :d="trace.lit" class="lit" stroke-width="3" />
    </svg>
    <div class="relative -mt-4 h-0" aria-hidden="true">
      <i class="absolute h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-earth bg-glow" :style="{ left: `${share * 100}%` }" />
    </div>
    <div class="relative mt-5 h-5 text-[0.8125rem] leading-5" aria-hidden="true">
      <span
        v-for="(start, name) in STARTS" :key="name"
        class="absolute whitespace-nowrap"
        :class="name === level ? 'font-bold text-cream' : name === 'quiet' ? 'hidden text-dust sm:inline' : 'text-dust'"
        :style="{ left: `${(start / FULL) * 100}%` }"
      >{{ $t(`tremor.level.${name}`) }}</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { TremorLevel } from '../utils/tremor'
import { fmtFixed } from '../utils/format'

/** Where each level starts, in times the usual move. FULL is the end of the scale. */
const STARTS: Record<TremorLevel, number> = { quiet: 0, normal: 0.5, moving: 1.5, strong: 2.5 }
const FULL = 3.2
const POINTS = 120

const props = defineProps<{ ratio: number; level: TremorLevel }>()
const { locale } = useI18n()

const timesText = computed(() => fmtFixed(props.ratio, locale.value, 1))
const share = computed(() => Math.min(props.ratio / FULL, 1))

/** A trace that shakes more the further it goes, split where today is. */
const trace = computed(() => {
  const points = Array.from({ length: POINTS + 1 }, (_, i) => {
    const along = i / POINTS
    const height = (0.06 + 0.94 * along * along) * 14
    return `${(along * 1000).toFixed(1)} ${(16 + height * (i % 2 ? 1 : -1) * (0.62 + 0.38 * Math.sin(i * 1.7))).toFixed(1)}`
  })
  const cut = Math.round(share.value * POINTS)
  const path = (list: string[]) => (list.length > 1 ? `M${list.join('L')}` : '')
  return { lit: path(points.slice(0, cut + 1)), rest: path(points.slice(cut)) }
})
</script>

<style scoped>
path {
  fill: none;
  stroke-linejoin: round;
  vector-effect: non-scaling-stroke;
}
.rest { stroke: #a3694a; }
.lit { stroke: #ffc79e; }
</style>
