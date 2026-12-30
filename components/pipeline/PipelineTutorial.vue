<template>
  <Modal v-model="show">
    <div
      role="dialog"
      aria-modal="true"
      :aria-label="$t('tutorial.dialog')"
      aria-describedby="tutorial-step-text"
      data-testid="pipeline-tutorial"
      class="w-[calc(100vw-2rem)] max-w-md overflow-hidden rounded-[1.75rem] bg-panel"
      @keydown.right="next"
      @keydown.left="prev"
    >
      <svg viewBox="0 0 360 140" class="block w-full bg-raised" aria-hidden="true">
        <component :is="step.art" />
      </svg>
      <div class="p-5 sm:p-7">
        <p class="text-[0.9375rem] text-mute" data-testid="tutorial-progress">{{ $t('tutorial.stepOf', { n: currentStep + 1, total: steps.length }) }}</p>
        <h2 class="text-2xl font-extrabold tracking-[-0.02em] text-ink" aria-live="polite">{{ step.title }}</h2>
        <p id="tutorial-step-text" class="mt-2 text-base leading-relaxed text-soft">{{ step.text }}</p>
        <div class="mt-5 flex gap-2">
          <button v-if="currentStep > 0" type="button" class="btn-line flex-none" @click="prev">{{ $t('tutorial.back') }}</button>
          <button ref="nextBtn" type="button" class="btn-primary flex-1" @click="next">{{ currentStep < steps.length - 1 ? $t('tutorial.next') : $t('tutorial.done') }}</button>
        </div>
        <button v-if="currentStep < steps.length - 1" type="button" class="mt-1 min-h-[2.75rem] w-full text-base font-semibold text-soft hover:text-ink" @click="close">{{ $t('tutorial.skip') }}</button>
      </div>
    </div>
  </Modal>
</template>

<script setup lang="ts">
const { t } = useI18n()
import { ref, computed, h, nextTick, onMounted, watch, type FunctionalComponent } from 'vue'
import Modal from '../Modal.vue'
import { signalPath } from '../../utils/pipeline/signal'

interface TutorialStep {
  art: FunctionalComponent
  title: string
  text: string
}

// ---- Drawings: one small scene per step ----
const COPPER = 'rgb(var(--c-ridge))'
const wire = (d: string) => h('path', { d, fill: 'none', stroke: COPPER, 'stroke-width': 3, 'stroke-linejoin': 'round' })
const card = (x: number, y: number, w: number, height: number, dashed = false) =>
  h('rect', { x, y, width: w, height, rx: 14, fill: dashed ? 'none' : 'rgb(var(--c-panel))', stroke: dashed ? 'rgb(var(--c-mute))' : 'rgb(var(--c-line))', 'stroke-width': 2, 'stroke-dasharray': dashed ? '7 6' : undefined })
const port = (cx: number, cy: number) => h('circle', { cx, cy, r: 7, fill: 'rgb(var(--c-panel))', stroke: COPPER, 'stroke-width': 3 })
const ridge = (x: number, y: number) =>
  h('path', { d: `M${x} ${y + 44}V${y + 26}C${x + 14} ${y + 22} ${x + 18} ${y + 4} ${x + 32} ${y + 6}S${x + 54} ${y + 16} ${x + 76} ${y}V${y + 44}Z`, fill: 'rgb(var(--c-s2))' })
const run = (kind: 'raw' | 'calm', x1: number, y1: number, x2: number, y2: number) => wire(signalPath(kind, { x: x1, y: y1 }, { x: x2, y: y2 })!)

const Flow: FunctionalComponent = () => [run('raw', 0, 70, 142, 70), card(142, 38, 76, 64), run('calm', 218, 70, 360, 70), port(142, 70), port(218, 70)]
const Add: FunctionalComponent = () => [
  card(40, 38, 110, 64), port(150, 70), card(210, 38, 110, 64, true),
  h('path', { d: 'M265 56V84M251 70H279', stroke: 'rgb(var(--c-ink))', 'stroke-width': 4, 'stroke-linecap': 'round' }),
]
const Join: FunctionalComponent = () => [card(24, 24, 100, 56), card(236, 60, 100, 56), run('raw', 124, 52, 236, 88), port(124, 52), port(236, 88)]
const Result: FunctionalComponent = () => [card(24, 42, 92, 56), run('calm', 116, 70, 206, 70), card(206, 22, 130, 96), ridge(222, 56), port(116, 70), port(206, 70)]

const show = ref(false)
const nextBtn = ref<HTMLButtonElement | null>(null)

// Four short steps so a new user reaches the canvas (and its templates) quickly. Pro is not pitched
// here: locked nodes and templates explain it when someone actually reaches for them.
const steps = computed((): TutorialStep[] => [
  { art: Flow, title: t('tutorial.welcome.title'), text: t('tutorial.welcome.text') },
  { art: Add, title: t('tutorial.add.title'), text: t('tutorial.add.text') },
  { art: Join, title: t('tutorial.connect.title'), text: t('tutorial.connect.text') },
  { art: Result, title: t('tutorial.run.title'), text: t('tutorial.run.text') },
])

const currentStep = ref(0)
const step = computed(() => steps.value[currentStep.value]!)

let returnFocus: HTMLElement | null = null
watch(show, async (open) => {
  if (open) {
    returnFocus = document.activeElement as HTMLElement | null
    await nextTick()
    nextBtn.value?.focus()
  } else {
    // Escape and the backdrop close through Modal's v-model; they count as dismissing too.
    try { localStorage.setItem('kalmate-pipeline-tutorial', 'done') } catch { /* storage blocked */ }
    returnFocus?.focus?.()
  }
})

function next() {
  if (currentStep.value < steps.value.length - 1) {
    currentStep.value++
  } else {
    close()
  }
}

function prev() {
  if (currentStep.value > 0) currentStep.value--
}

function close() {
  show.value = false
}

onMounted(() => {
  let seen = true
  try { seen = !!localStorage.getItem('kalmate-pipeline-tutorial') } catch { /* storage blocked: skip */ }
  if (!seen) show.value = true
})
</script>
