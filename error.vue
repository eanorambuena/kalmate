<script setup lang="ts">
const { t } = useI18n()
useLocaleSeoHead()
const props = defineProps<{
  error: { statusCode?: number; statusMessage?: string; message?: string }
}>()

const is404 = computed(() => props.error?.statusCode === 404)
useHead(() => ({ title: is404.value ? t('common.notFoundTitle') : t('common.errorTitle') }))

function retry() {
  if (import.meta.client) window.location.reload()
}
</script>

<template>
  <main class="min-h-screen bg-[#0a0a0a] flex items-center justify-center px-4">
    <div class="text-center max-w-md">
      <div data-testid="error-code" class="text-4xl font-bold text-[#ff1744] font-mono mb-2" aria-hidden="true">{{ error.statusCode || 500 }}</div>
      <h1 data-testid="error-title" class="text-white text-lg font-sans font-semibold mb-1">
        {{ is404 ? t('common.notFoundTitle') : t('common.errorTitle') }}
        <span class="sr-only">({{ error.statusCode || 500 }})</span>
      </h1>
      <p data-testid="error-message" class="text-[#aaa] text-sm font-sans">{{ is404 ? t('common.notFound') : t('common.errorDetail') }}</p>
      <div class="flex flex-wrap items-center justify-center gap-3 mt-4">
        <NuxtLink to="/terminal" class="text-[#00c853] hover:underline text-sm font-sans">{{ t('common.backToTerminal') }}</NuxtLink>
        <template v-if="!is404">
          <span class="text-[#333]" aria-hidden="true">|</span>
          <button type="button" class="text-[#00c853] hover:underline text-sm font-sans cursor-pointer" @click="retry">{{ t('common.retry') }}</button>
        </template>
        <span class="text-[#333]" aria-hidden="true">|</span>
        <NuxtLink to="/" class="text-[#00c853] hover:underline text-sm font-sans">{{ t('common.home') }}</NuxtLink>
      </div>
    </div>
  </main>
</template>
