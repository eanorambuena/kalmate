<script setup lang="ts">
const { t } = useI18n()
useLocaleSeoHead()
useThemeHead()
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
  <div class="min-h-screen bg-sky font-sans text-ink">
    <Header />
    <main>
      <NoticePage scene="error">
        <p data-testid="error-code" class="text-lg font-bold text-accent xl:text-2xl" aria-hidden="true">{{ error.statusCode || 500 }}</p>
        <h1 data-testid="error-title" class="max-w-[20ch] text-balance text-[2.125rem] font-extrabold leading-[1.08] tracking-[-0.025em] text-ink sm:text-5xl xl:text-6xl">
          {{ is404 ? t('common.notFoundTitle') : t('common.errorTitle') }}
          <span class="sr-only">({{ error.statusCode || 500 }})</span>
        </h1>
        <p data-testid="error-message" class="mt-3 max-w-[48ch] text-lg text-soft xl:text-xl">{{ is404 ? t('common.notFound') : t('common.errorDetail') }}</p>
        <div class="mt-5 flex flex-wrap gap-2">
          <NuxtLink to="/terminal" class="btn-primary">{{ t('common.backToTerminal') }}</NuxtLink>
          <button v-if="!is404" type="button" class="btn-line" @click="retry">{{ t('common.retry') }}</button>
          <NuxtLink to="/" class="btn-line">{{ t('common.home') }}</NuxtLink>
        </div>
      </NoticePage>
    </main>
  </div>
</template>
