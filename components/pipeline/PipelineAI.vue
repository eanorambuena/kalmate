<template>
  <div v-if="open" data-testid="ai-panel" class="fixed z-30 pointer-events-none" :style="panelPos"
       role="dialog" aria-modal="false" :aria-label="$t('ai.title')" @keydown.esc.stop="close">
    <div class="w-[min(24rem,calc(100vw-1rem))] max-h-[calc(100dvh-6rem)] bg-[#111] border border-[#333] rounded-2xl shadow-2xl pointer-events-auto flex flex-col overflow-hidden transition-shadow duration-200 hover:shadow-[0_0_30px_rgba(0,200,83,0.1)]"
         ref="panelRef">
      <div
        class="flex items-center justify-between px-4 py-2.5 border-b border-[#222] cursor-grab active:cursor-grabbing select-none"
        @mousedown="startDrag"
      >
        <span class="text-xs font-bold text-[#00c853] uppercase tracking-wider">{{ $t('ai.title') }}</span>
        <button class="text-[#888] hover:text-white text-lg leading-none px-1.5 py-0.5 rounded-lg hover:bg-[#222] transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#00c853]" @click="close" :title="$t('common.close')" :aria-label="$t('common.close')"><span aria-hidden="true">✕</span></button>
      </div>

      <div class="flex-1 overflow-y-auto px-4 py-3 space-y-3 min-h-0" ref="messagesRef">
        <div v-if="!conversation.length" class="text-[#aaa] text-xs text-center mt-6 leading-relaxed">
          <p>{{ $t('ai.intro') }}</p>
          <p class="mt-2 text-[#999]">{{ $t('ai.tryOne') }}</p>
          <div class="mt-2 flex flex-wrap justify-center gap-2">
            <button v-for="ex in examples" :key="ex" type="button" data-testid="ai-example"
                    class="text-left text-[11px] text-[#ccc] bg-[#1a1a1a] border border-[#333] rounded-full px-3 py-1.5 min-h-[32px] hover:border-[#00c853] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#00c853]"
                    :disabled="generating" @click="useExample(ex)">{{ ex }}</button>
          </div>
          <p class="mt-3 text-[10px] text-[#888]">{{ $t('ai.disclaimer') }}</p>
        </div>
        <div v-for="(msg, i) in conversation" :key="i" class="flex" :class="msg.role === 'user' ? 'justify-end' : 'justify-start'">
          <div class="text-xs max-w-[85%] rounded-2xl px-3.5 py-2 leading-relaxed break-words" :class="msg.role === 'user' ? 'bg-[#00c853]/20 text-white' : 'bg-[#222] text-[#ccc]'">
            {{ msg.content }}
          </div>
        </div>
        <div v-if="generating" class="flex justify-start">
          <div class="bg-[#222] rounded-2xl px-3.5 py-2 text-[#aaa] text-xs animate-pulse motion-reduce:animate-none">{{ $t('ai.generating') }}</div>
        </div>
      </div>

      <div role="status" aria-live="polite">
        <div v-if="error" class="px-4 py-1.5 bg-[#ff1744]/10 border-t border-[#ff1744]/20 text-[#ff6b81] text-[11px]">
          {{ error }}
        </div>
        <div v-if="quotaReached" data-testid="ai-quota-reached" class="px-4 py-1.5 bg-[#ff69b4]/10 border-t border-[#ff69b4]/20 text-[#ffb3d9] text-[11px] leading-snug">
          <template v-if="isPro">{{ $t('ai.quotaPro') }}</template>
          <template v-else>
            {{ $t('ai.quotaFree', { free: limits.free, pro: limits.pro }) }}
            <NuxtLink to="/terminal/pricing" data-testid="ai-quota-pricing" class="underline underline-offset-2 font-bold text-white hover:text-[#ff69b4] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#ff69b4]">{{ $t('ai.seePlans') }}</NuxtLink>
          </template>
        </div>
        <div v-if="rateLimitLeft > 0" data-testid="ai-rate-limited" class="px-4 py-1.5 bg-[#ffab00]/10 border-t border-[#ffab00]/20 text-[#ffcc66] text-[11px] leading-snug">
          {{ $t('ai.rateLimitedFallback', { seconds: rateLimitLeft }) }}
        </div>
        <div v-if="result && !generating" class="px-4 py-1.5 bg-[#00c853]/10 border-t border-[#00c853]/20 text-[#00c853] text-[11px]">
          {{ $t('ai.counts', { nodes: result.nodes.length, edges: result.edges.length }) }} · {{ $t('ai.nextStep') }}
        </div>
      </div>

      <div class="p-3 border-t border-[#222]">
        <div class="flex gap-2">
          <label for="ai-query" class="sr-only">{{ $t('ai.inputLabel') }}</label>
          <input
            id="ai-query"
            ref="inputRef"
            v-model="query"
            maxlength="2000"
            autocomplete="off"
            data-testid="ai-input"
            type="text"
            :placeholder="$t('ai.placeholder')"
            class="flex-1 bg-[#222] border border-[#444] rounded-xl px-3 py-2 text-white text-xs font-mono outline-none focus:border-[#00c853] focus-visible:ring-2 focus-visible:ring-[#00c853]/60 transition-colors min-w-0"
            @keydown.enter="doGenerate"
            :disabled="generating"
          />
          <button
            class="bg-[#00c853] hover:bg-[#00e676] text-black font-bold px-3 py-2 rounded-xl transition-colors disabled:opacity-40 flex items-center focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00c853]"
            :disabled="generating || !query.trim()"
            data-testid="ai-send"
            @click="doGenerate"
            :title="$t('ai.generate')"
            :aria-label="$t('ai.generate')"
            :aria-busy="generating"
          >
            <Sparkles class="w-4 h-4" v-if="!generating" aria-hidden="true" />
            <span v-else class="animate-pulse motion-reduce:animate-none text-[10px]" aria-hidden="true">...</span>
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, nextTick, onUnmounted } from 'vue'
import { useAIPipeline } from '~/composables/useAIPipeline'
import { Sparkles } from '@lucide/vue'
import { usePlan } from '~/composables/usePlan'
import { PLAN_LIMITS } from '~/utils/billing/plans'

const { t } = useI18n()
const engineError = useEngineError()

const props = defineProps<{ modelValue: boolean }>()
const emit = defineEmits<{
  'update:modelValue': [value: boolean]
  apply: [plan: { nodes: any[]; edges: any[] }]
}>()

const { generate } = useAIPipeline()
const { isPro } = usePlan()
const limits = { free: PLAN_LIMITS.free.aiPerDay, pro: PLAN_LIMITS.pro.aiPerDay }
/** True after the server refused a generation because today's AI quota is used up. */
const quotaReached = ref(false)

const open = ref(props.modelValue)
const query = ref('')
const generating = ref(false)
const error = ref('')
const result = ref<{ nodes: any[]; edges: any[] } | null>(null)
const conversation = ref<Array<{ role: string; content: string }>>([])
const messagesRef = ref<HTMLElement | null>(null)
const panelRef = ref<HTMLElement | null>(null)
const inputRef = ref<HTMLInputElement | null>(null)
const examples = computed(() => [t('ai.example1'), t('ai.example2'), t('ai.example3')])

/** Seconds until the AI service accepts requests again after a 429; the local generator keeps working meanwhile. */
const rateLimitLeft = ref(0)
let rateTimer: ReturnType<typeof setInterval> | undefined
function startRateLimit(seconds: number) {
  rateLimitLeft.value = seconds
  clearInterval(rateTimer)
  rateTimer = setInterval(() => {
    rateLimitLeft.value = Math.max(0, rateLimitLeft.value - 1)
    if (rateLimitLeft.value === 0) clearInterval(rateTimer)
  }, 1000)
}

function useExample(ex: string) {
  query.value = ex
  doGenerate()
}

/** Sidebar palette width (w-52) plus gutter. On md+ the panel must not cover the palette. */
const SIDEBAR_CLEARANCE = 216
const posX = ref(SIDEBAR_CLEARANCE + 16)
const posY = ref(80)
const dragging = ref(false)
const dragOffset = { x: 0, y: 0 }

watch(() => props.modelValue, (v) => { open.value = v })
// Move focus into the panel when it opens so keyboard users can type right away.
watch(open, (v) => { if (v) nextTick(() => inputRef.value?.focus()) }, { immediate: true })
watch(open, (v) => { emit('update:modelValue', v) })

function startDrag(e: MouseEvent) {
  const panel = panelRef.value
  if (!panel) return
  const rect = panel.getBoundingClientRect()
  dragOffset.x = e.clientX - rect.left
  dragOffset.y = e.clientY - rect.top
  dragging.value = true
  document.addEventListener('mousemove', onDrag)
  document.addEventListener('mouseup', stopDrag)
}

function onDrag(e: MouseEvent) {
  if (!dragging.value) return
  const onDesktop = typeof window !== 'undefined' && window.matchMedia('(min-width: 768px)').matches
  posX.value = Math.max(onDesktop ? SIDEBAR_CLEARANCE : 8, e.clientX - dragOffset.x)
  posY.value = Math.max(8, e.clientY - dragOffset.y)
}

function stopDrag() {
  dragging.value = false
  document.removeEventListener('mousemove', onDrag)
  document.removeEventListener('mouseup', stopDrag)
}

onUnmounted(() => {
  stopDrag()
  clearInterval(rateTimer)
})

const panelPos = computed(() => ({
  // Phones: pin to the left gutter so the panel never runs off screen.
  left: (typeof window !== 'undefined' && window.innerWidth < 768 ? 8 : posX.value) + 'px',
  top: posY.value + 'px',
}))

async function doGenerate() {
  if (!query.value.trim()) return
  const q = query.value.trim()
  conversation.value.push({ role: 'user', content: q })
  query.value = ''
  generating.value = true
  error.value = ''
  result.value = null
  nextTick(() => scrollBottom())
  const plan = await generate(q)
  quotaReached.value = 'quotaReached' in plan
  if ('error' in plan) {
    error.value = engineError(plan)
    conversation.value.push({ role: 'assistant', content: error.value })
  } else {
    result.value = plan
    if (plan.rateLimitedSec) startRateLimit(plan.rateLimitedSec)
    const summary = t('ai.ready', { nodes: plan.nodes.length, edges: plan.edges.length })
    conversation.value.push({ role: 'assistant', content: summary })
    emit('apply', plan)
  }
  generating.value = false
  nextTick(() => scrollBottom())
}

function scrollBottom() {
  if (messagesRef.value) {
    messagesRef.value.scrollTop = messagesRef.value.scrollHeight
  }
}

function close() {
  open.value = false
  // Return focus to the toggle that opened the panel.
  nextTick(() => (document.querySelector('[data-testid="ai-toggle"]') as HTMLElement | null)?.focus())
}
</script>
