<template>
  <Modal v-model="show">
    <div
      role="dialog"
      aria-modal="true"
      :aria-label="$t('tutorial.dialog')"
      aria-describedby="tutorial-step-text"
      data-testid="pipeline-tutorial"
      class="bg-panel border border-line rounded-2xl p-6 sm:p-8 max-w-lg w-[calc(100vw-2rem)] shadow-2xl"
      @keydown.right="next"
      @keydown.left="prev"
    >
      <button
        type="button"
        class="absolute top-4 right-4 text-mute hover:text-ink text-lg cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent rounded"
        :aria-label="$t('tutorial.skip')"
        @click="close"
      >
        <span aria-hidden="true">✕</span>
      </button>

      <div class="text-center mb-6">
        <div class="w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-4" :style="{ background: step.color + '20' }" aria-hidden="true">
          <component :is="step.icon" class="w-7 h-7" :style="{ color: step.color }" />
        </div>
        <p class="text-[10px] font-mono uppercase tracking-wider text-mute mb-1" data-testid="tutorial-progress">
          {{ $t('tutorial.stepOf', { n: currentStep + 1, total: steps.length }) }}
        </p>
        <h2 class="text-ink font-bold text-lg mb-2" aria-live="polite">{{ step.title }}</h2>
        <p id="tutorial-step-text" class="text-soft text-sm leading-relaxed">{{ step.text }}</p>
      </div>

      <div class="flex items-center justify-between gap-3">
        <button type="button" class="text-mute hover:text-ink text-xs transition-colors cursor-pointer" @click="close">
          {{ $t('tutorial.skip') }}
        </button>
        <div class="flex items-center gap-2" aria-hidden="true">
          <div v-for="(s, i) in steps" :key="i" class="w-2 h-2 rounded-full transition-colors" :class="i === currentStep ? 'bg-primary' : 'bg-line'" />
        </div>
        <div class="flex gap-2">
          <button
            v-if="currentStep > 0"
            type="button"
            class="px-4 py-2 bg-raised text-soft text-sm rounded-xl hover:bg-line transition-colors cursor-pointer"
            @click="prev"
          >
            {{ $t('tutorial.back') }}
          </button>
          <button
            ref="nextBtn"
            type="button"
            class="px-5 py-2 text-sm font-bold rounded-xl transition-colors cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            :style="{ background: step.color, color: 'rgb(var(--c-panel))' }"
            @click="next"
          >
            {{ currentStep < steps.length - 1 ? $t('tutorial.next') : $t('tutorial.done') }}
          </button>
        </div>
      </div>
    </div>
  </Modal>
</template>

<script setup lang="ts">
const { t } = useI18n()
import { ref, computed, nextTick, onMounted, watch, type Component } from 'vue'
import Modal from '../Modal.vue'
import { Shuffle, Plus, Link2, Play } from '@lucide/vue'

interface TutorialStep {
  icon: Component
  color: string
  title: string
  text: string
}

const show = ref(false)
const nextBtn = ref<HTMLButtonElement | null>(null)

// Four short steps so a new user reaches the canvas (and its templates) quickly. Pro is not pitched
// here: locked nodes and templates explain it when someone actually reaches for them.
const steps = computed((): TutorialStep[] => [
  { icon: Shuffle, color: 'var(--node-input)', title: t('tutorial.welcome.title'), text: t('tutorial.welcome.text') },
  { icon: Plus, color: 'var(--node-input)', title: t('tutorial.add.title'), text: t('tutorial.add.text') },
  { icon: Link2, color: 'var(--node-process)', title: t('tutorial.connect.title'), text: t('tutorial.connect.text') },
  { icon: Play, color: 'var(--node-process)', title: t('tutorial.run.title'), text: t('tutorial.run.text') },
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
