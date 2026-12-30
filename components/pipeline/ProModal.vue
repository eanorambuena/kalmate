<template>
  <Modal v-model="open">
    <div data-testid="pro-modal" role="dialog" aria-modal="true" aria-labelledby="pro-modal-title" class="flex max-h-[calc(100dvh-2rem)] w-[calc(100vw-2rem)] max-w-md flex-col overflow-hidden rounded-[1.75rem] bg-panel">
      <div class="relative flex-none">
        <MountainChart class="h-28 bg-raised sm:h-36" :prices="SAMPLE.prices" :ground="0.94" aria-hidden="true" />
        <button type="button" class="absolute right-3 top-3 flex h-11 w-11 items-center justify-center rounded-xl bg-panel text-ink" data-testid="pro-modal-close" :aria-label="$t('common.close')" @click="open = false"><X class="h-5 w-5" aria-hidden="true" /></button>
      </div>
      <div class="min-h-0 flex-1 overflow-y-auto px-5 pb-5 pt-4 sm:px-7 sm:pb-7">
        <h2 id="pro-modal-title" class="text-[1.75rem] font-extrabold leading-tight tracking-[-0.02em] text-ink">{{ $t('pro.unlock') }} {{ $t('pro.name') }}</h2>
        <p class="mt-1 text-base text-soft">{{ $t('pro.tagline') }}</p>
        <ul class="mt-3">
          <li v-for="f in proFeatures" :key="f.label" class="flex gap-3 border-t border-line py-2.5 text-base text-ink">
            <component :is="f.icon" class="mt-0.5 h-5 w-5 flex-none text-accent" aria-hidden="true" />{{ f.label }}
          </li>
        </ul>
        <p class="border-t border-line pt-3 text-base text-soft"><strong class="text-2xl font-extrabold text-ink">{{ $t('pro.price') }}</strong> {{ $t('pro.once') }}</p>
        <p class="text-[0.9375rem] text-soft" data-testid="pro-modal-trial">{{ $t('pro.trial') }}</p>
        <button type="button" class="btn-primary mt-4 w-full" data-testid="pro-modal-upgrade" @click="goPricing">{{ $t('pro.activate') }}</button>
        <button type="button" class="mt-1 min-h-[2.75rem] w-full text-base font-semibold text-soft hover:text-ink" data-testid="pro-modal-free" @click="open = false">{{ $t('pro.keepFree') }}</button>
        <p class="mt-2 text-[0.8125rem] leading-snug text-mute">{{ $t('pro.freeNote') }} {{ $t('pro.methods') }} {{ $t('pro.disclaimer') }}</p>
      </div>
    </div>
  </Modal>
</template>

<script setup lang="ts">
const { t } = useI18n()
import { ref, watch } from 'vue'
import Modal from '../Modal.vue'
import { trackStep } from '../../composables/useFunnel'
import { Activity, BarChart3, Sparkles, X, Zap } from '@lucide/vue'
import { SAMPLE } from '../../utils/landingSample'
import { PLAN_LIMITS } from '../../utils/billing/plans'

const props = defineProps<{ modelValue?: boolean }>()
const emit = defineEmits<{ 'update:modelValue': [value: boolean] }>()
const open = ref(props.modelValue ?? false)

watch(() => props.modelValue, (v) => { open.value = v ?? false })
watch(open, (v) => {
  emit('update:modelValue', v)
  if (v) trackStep('pro_modal_view')
})

const proFeatures = computed(() => [
  { icon: Sparkles, label: t('pro.f.forecast') },
  { icon: BarChart3, label: t('pro.f.templates') },
  { icon: Zap, label: t('pro.f.ai', { pro: PLAN_LIMITS.pro.aiPerDay, free: PLAN_LIMITS.free.aiPerDay }) },
  { icon: Activity, label: t('pro.f.saved', { free: PLAN_LIMITS.free.savedPipelines ?? 0 }) },
])

function goPricing() {
  window.location.href = '/terminal/pricing'
}
</script>
