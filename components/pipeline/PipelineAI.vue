<template>
  <div v-if="open" class="fixed inset-0 z-[55] bg-deep/60 md:hidden" aria-hidden="true" @click="close" />
  <div
    v-if="open"
    data-testid="ai-panel"
    class="fixed inset-x-0 bottom-0 z-[56] flex max-h-[80dvh] flex-col rounded-t-[1.75rem] bg-panel md:inset-x-auto md:bottom-auto md:right-8 md:top-[9rem] md:max-h-[calc(100dvh-10rem)] md:w-[26rem] md:rounded-[1.5rem] md:border md:border-line md:shadow-xl xl:right-12"
    role="dialog"
    aria-modal="false"
    :aria-label="$t('ai.title')"
    @keydown.esc.stop="close"
  >
    <div class="flex items-center justify-between pl-5 pr-3 pt-3">
      <h2 class="text-xl font-extrabold text-ink">{{ $t('ai.title') }}</h2>
      <button type="button" class="icon-btn" :title="$t('common.close')" :aria-label="$t('common.close')" @click="close"><X class="h-5 w-5" aria-hidden="true" /></button>
    </div>

    <div ref="messagesRef" class="min-h-0 flex-1 space-y-2 overflow-y-auto px-5 py-2">
      <template v-if="!conversation.length">
        <p class="text-base text-soft">{{ $t('ai.intro') }}</p>
        <ul class="divide-y divide-line">
          <li v-for="ex in examples" :key="ex">
            <button type="button" data-testid="ai-example" class="flex min-h-[3rem] w-full items-center gap-3 text-left text-base font-semibold text-ink hover:text-accent" :disabled="generating" @click="useExample(ex)">
              <Sparkles class="h-4 w-4 flex-none text-accent" aria-hidden="true" />{{ ex }}
            </button>
          </li>
        </ul>
      </template>
      <div v-for="(msg, i) in conversation" :key="i" class="flex" :class="msg.role === 'user' ? 'justify-end' : 'justify-start'">
        <p class="max-w-[85%] break-words rounded-2xl px-4 py-2.5 text-[0.9375rem] leading-snug" :class="msg.role === 'user' ? 'bg-primary text-onprimary' : 'bg-raised text-ink'">{{ msg.content }}</p>
      </div>
      <p v-if="generating" class="w-max animate-pulse rounded-2xl bg-raised px-4 py-2.5 text-[0.9375rem] text-soft motion-reduce:animate-none">{{ $t('ai.generating') }}</p>
    </div>

    <div role="status" aria-live="polite" class="space-y-1 px-5 text-sm">
      <p v-if="error && !conversation.length" class="text-down">{{ error }}</p>
      <p v-if="quotaReached" data-testid="ai-quota-reached" class="text-soft">
        <template v-if="isPro">{{ $t('ai.quotaPro') }}</template>
        <template v-else>
          {{ $t('ai.quotaFree', { free: limits.free, pro: limits.pro }) }}
          <NuxtLink to="/terminal/pricing" data-testid="ai-quota-pricing" class="font-bold text-accent underline underline-offset-2">{{ $t('ai.seePlans') }}</NuxtLink>
        </template>
      </p>
      <p v-if="rateLimitLeft > 0" data-testid="ai-rate-limited" class="text-warn">{{ $t('ai.rateLimitedFallback', { seconds: rateLimitLeft }) }}</p>
    </div>

    <form class="px-5 pb-4 pt-2" @submit.prevent="doGenerate">
      <div class="flex gap-2">
        <label for="ai-query" class="sr-only">{{ $t('ai.inputLabel') }}</label>
        <input id="ai-query" ref="inputRef" v-model="query" maxlength="2000" autocomplete="off" data-testid="ai-input" type="text" :placeholder="$t('ai.placeholder')" class="field h-12 min-w-0 flex-1" :disabled="generating">
        <button type="submit" class="btn-primary w-12 flex-none px-0" :disabled="generating || !query.trim()" data-testid="ai-send" :title="$t('ai.generate')" :aria-label="$t('ai.generate')" :aria-busy="generating">
          <ArrowUp class="h-5 w-5" aria-hidden="true" />
        </button>
      </div>
      <p class="mt-2 text-[0.8125rem] text-mute">{{ $t('ai.disclaimer') }}</p>
    </form>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, nextTick, onUnmounted } from 'vue'
import { useAIPipeline } from '~/composables/useAIPipeline'
import { ArrowUp, Sparkles, X } from '@lucide/vue'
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
const conversation = ref<Array<{ role: string; content: string }>>([])
const messagesRef = ref<HTMLElement | null>(null)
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

watch(() => props.modelValue, (v) => { open.value = v })
// Move focus into the panel when it opens so keyboard users can type right away.
watch(open, (v) => { if (v) nextTick(() => inputRef.value?.focus()) }, { immediate: true })
watch(open, (v) => { emit('update:modelValue', v) })

onUnmounted(() => clearInterval(rateTimer))

async function doGenerate() {
  if (!query.value.trim()) return
  const q = query.value.trim()
  conversation.value.push({ role: 'user', content: q })
  query.value = ''
  generating.value = true
  error.value = ''
  nextTick(() => scrollBottom())
  const plan = await generate(q)
  quotaReached.value = 'quotaReached' in plan
  if ('error' in plan) {
    error.value = engineError(plan)
    conversation.value.push({ role: 'assistant', content: error.value })
  } else {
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
