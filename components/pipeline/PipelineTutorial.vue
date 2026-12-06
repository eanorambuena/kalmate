<template>
  <Modal v-model="show">
    <div class="bg-[#111] border border-[#333] rounded-2xl p-8 max-w-lg w-full shadow-2xl">
      <button class="absolute top-4 right-4 text-[#aaa] hover:text-white text-lg cursor-pointer" @click="close">✕</button>

      <div class="text-center mb-6">
        <div class="w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-4" :style="{ background: step.color + '20' }">
          <component :is="step.icon" class="w-7 h-7" :style="{ color: step.color }" />
        </div>
        <h3 class="text-white font-bold text-lg mb-2">{{ step.title }}</h3>
        <p class="text-[#aaa] text-sm leading-relaxed">{{ step.text }}</p>
      </div>

      <div v-if="step.code" class="bg-[#0a0a0a] border border-[#222] rounded-xl p-3 mb-6 text-left font-mono text-xs text-[#aaa]">
        <div v-for="(line, i) in step.code" :key="i">{{ line }}</div>
      </div>

      <div class="flex items-center justify-between gap-3">
        <button class="text-[#aaa] hover:text-white text-xs transition-colors cursor-pointer" @click="close">
          {{ $t('tutorial.skip') }}
        </button>
        <div class="flex items-center gap-2">
          <div v-for="(s, i) in steps" :key="i" class="w-2 h-2 rounded-full transition-colors" :class="i === currentStep ? 'bg-[#00c853]' : 'bg-[#333]'" />
        </div>
        <div class="flex gap-2">
          <button
            v-if="currentStep > 0"
            class="px-4 py-2 bg-[#222] text-[#ccc] text-sm rounded-xl hover:bg-[#333] transition-colors cursor-pointer"
            @click="prev"
          >
            {{ $t('tutorial.back') }}
          </button>
          <button
            class="px-5 py-2 text-sm font-bold rounded-xl transition-colors cursor-pointer"
            :style="{ background: step.color, color: '#000' }"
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
import { ref, computed, onMounted, type Component } from 'vue'
import Modal from '../Modal.vue'
import { Shuffle, Plus, Link2, Package, Diamond, Play } from '@lucide/vue'

interface TutorialStep {
  icon: Component
  color: string
  title: string
  text: string
  code?: string[]
}

const show = ref(false)

const steps = computed((): TutorialStep[] => [
  { icon: Shuffle, color: '#2979ff', title: t('tutorial.welcome.title'), text: t('tutorial.welcome.text') },
  { icon: Plus, color: '#2979ff', title: t('tutorial.add.title'), text: t('tutorial.add.text') },
  { icon: Link2, color: '#00c853', title: t('tutorial.connect.title'), text: t('tutorial.connect.text') },
  { icon: Package, color: '#2979ff', title: t('tutorial.nodes.title'), text: t('tutorial.nodes.text') },
  { icon: Diamond, color: '#ff69b4', title: t('tutorial.pro.title'), text: t('tutorial.pro.text') },
  { icon: Play, color: '#2979ff', title: t('tutorial.run.title'), text: t('tutorial.run.text') },
])

const currentStep = ref(0)
const step = computed(() => steps.value[currentStep.value]!)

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
  if (import.meta.client) localStorage.setItem('kalmate-pipeline-tutorial', 'done')
  show.value = false
}

onMounted(() => {
  if (import.meta.client && !localStorage.getItem('kalmate-pipeline-tutorial')) {
    show.value = true
  }
})
</script>
