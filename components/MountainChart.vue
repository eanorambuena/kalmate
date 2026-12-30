<template>
  <div
    v-if="mountain"
    class="relative"
    :role="interactive ? 'group' : label ? 'img' : undefined"
    :aria-label="label || undefined"
    :aria-hidden="label ? undefined : 'true'"
    :tabindex="interactive ? 0 : undefined"
    :class="interactive ? 'cursor-crosshair touch-pan-y focus:outline-none focus-visible:ring-4 focus-visible:ring-inset focus-visible:ring-accent' : ''"
    data-testid="mountain"
    @pointermove="onPointer"
    @pointerdown="onPointer"
    @pointerleave="onLeave"
    @keydown="onKey"
  >
    <svg class="absolute inset-0 h-full w-full" :viewBox="`0 0 ${SIZE} ${SIZE}`" preserveAspectRatio="none" aria-hidden="true">
      <path v-if="mountain.far" :d="mountain.far" class="far" />
      <path v-for="layer in mountain.strata" :key="layer.path" :d="layer.path" :fill="EARTH[layer.depth]" />
      <rect x="0" :y="mountain.soilY" :width="SIZE" :height="SIZE - mountain.soilY" :fill="SOIL" />
      <template v-if="mountain.forecast">
        <path :d="mountain.forecast.shade" :fill="SOIL" fill-opacity=".3" />
        <path :d="mountain.forecast.mist" class="mist" />
      </template>
      <path :d="mountain.ridge" class="ridge" :stroke-width="mini ? 1.2 : 2.2" />
      <rect x="0" :y="mountain.tremor.band.y" :width="mountain.tremor.band.width" :height="mountain.tremor.band.height" fill="#C9713D" fill-opacity=".42" />
      <path v-for="mark in marks" :key="mark" :d="markPath(mark)" stroke="#FBEDE6" stroke-width="1.5" stroke-dasharray="2 5" />
      <path :d="mountain.tremor.line" stroke="#FBEDE6" :stroke-width="mini ? 1.1 : 1.6" />
      <path v-if="mountain.levelY !== null" :d="`M0 ${mountain.levelY}H${SIZE}`" class="level" stroke-width="2.5" stroke-dasharray="8 6" />
      <path :d="mountain.price" class="price" :stroke-width="mini ? 1.3 : 1.9" />
      <path v-if="mountain.forecast" :d="mountain.forecast.line" class="price" stroke-width="2.2" stroke-dasharray="2 6" />
      <path v-if="activePoint" :d="`M${activePoint.x * SIZE} 0V${SIZE}`" class="price" stroke-width="1" stroke-opacity=".55" />
    </svg>
    <template v-if="!mini">
      <i v-for="mark in marks" :key="`dot-${mark}`" class="dot h-3 w-3 border-[2.5px] border-glow bg-earth" :style="at(mountain.points[mark]?.x, mountain.points[mark]?.moveY)" />
      <i class="dot h-3 w-3 border-2 border-sky bg-ink" :style="at(shown.x, shown.y)" />
      <i class="dot h-2.5 w-2.5 bg-glow" :style="at(shown.x, shown.moveY)" />
    </template>
    <slot :mountain="mountain" />
  </div>
</template>

<script setup lang="ts">
import { buildMountain, SIZE } from '../utils/mountain'
import { localTrendFilter } from '../utils/kalman'

const EARTH = ['#E28C50', '#CD7541', '#B26036', '#954C2B', '#783A20']
const SOIL = '#552611'

const props = withDefaults(defineProps<{
  prices: number[]
  /** Trend at each price. Computed with the Kalman filter when omitted. */
  trend?: number[]
  forecast?: { predicted: number[]; lower: number[]; upper: number[] } | null
  /** Draw a slower trend as a far ridge. */
  far?: boolean
  level?: number | null
  /** Indexes of prices to join with their daily move below ground. */
  marks?: number[]
  /** Accessible description. Without it the drawing is hidden from assistive technology. */
  label?: string
  /** Table-size drawing: thinner lines, two strata, no dots. */
  mini?: boolean
  /** Lets the pointer, touch and arrow keys pick a day; read it with v-model:active. */
  interactive?: boolean
  ground?: number
  top?: number
  base?: number
  right?: number
}>(), { trend: undefined, forecast: null, far: false, level: null, marks: () => [], label: '', mini: false, interactive: false, ground: undefined, top: undefined, base: undefined, right: undefined })

const active = defineModel<number | null>('active', { default: null })

const mountain = computed(() => buildMountain({
  prices: props.prices,
  trend: props.trend ?? localTrendFilter(props.prices).smoothed,
  forecast: props.forecast,
  far: props.far ? localTrendFilter(props.prices, 'smooth').smoothed : null,
  level: props.level,
  strata: props.mini ? 2 : 5,
  ground: props.ground ?? (props.mini ? 0.56 : undefined),
  top: props.top ?? (props.mini ? 0.08 : undefined),
  base: props.base ?? (props.mini ? 0.08 : undefined),
  right: props.right ?? (props.mini ? 0 : 0.04),
}))

const activePoint = computed(() => (active.value === null ? null : mountain.value?.points[active.value] ?? null))
const shown = computed(() => activePoint.value ?? mountain.value!.points[mountain.value!.points.length - 1]!)

function at(x: number | undefined, y: number | null | undefined) {
  return x === undefined || y === null || y === undefined ? { display: 'none' } : { left: `${x * 100}%`, top: `${y * 100}%` }
}

function markPath(index: number): string {
  const point = mountain.value?.points[index]
  return point?.moveY == null ? '' : `M${point.x * SIZE} ${point.y * SIZE}V${point.moveY * SIZE}`
}

function onPointer(event: PointerEvent) {
  if (!props.interactive || !mountain.value) return
  const box = (event.currentTarget as HTMLElement).getBoundingClientRect()
  const points = mountain.value.points
  const last = points[points.length - 1]!.x
  const share = (event.clientX - box.left) / box.width / last
  active.value = Math.max(1, Math.min(points.length - 1, Math.round(share * (points.length - 1))))
}

function onLeave() {
  if (props.interactive) active.value = null
}

function onKey(event: KeyboardEvent) {
  if (!props.interactive || !mountain.value) return
  const last = mountain.value.points.length - 1
  const now = active.value ?? last
  const next = { ArrowLeft: now - 1, ArrowRight: now + 1, Home: 1, End: last }[event.key]
  if (event.key === 'Escape') active.value = null
  if (next === undefined) return
  event.preventDefault()
  active.value = Math.max(1, Math.min(last, next))
}
</script>

<style scoped>
path:not([fill]) {
  fill: none;
}
path {
  stroke-linejoin: round;
  stroke-linecap: round;
  vector-effect: non-scaling-stroke;
}
path.far {
  fill: rgb(var(--c-far));
}
path.mist {
  fill: rgb(var(--c-ink) / 0.14);
}
.ridge {
  stroke: rgb(var(--c-ridge));
}
.price {
  stroke: rgb(var(--c-ink));
}
.level {
  stroke: rgb(var(--c-up));
}
.dot {
  position: absolute;
  border-radius: 9999px;
  transform: translate(-50%, -50%);
}
</style>
