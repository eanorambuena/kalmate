<script setup lang="ts">
const { t } = useI18n()
defineProps<{
  error: { statusCode?: number; statusMessage?: string; message?: string }
}>()

function retry() {
  if (import.meta.client) window.location.reload()
}
</script>

<template>
  <div class="min-h-screen bg-[#0a0a0a] flex items-center justify-center">
    <div class="text-center">
      <div class="text-4xl font-bold text-[#ff1744] font-mono mb-2">{{ error.statusCode || 500 }}</div>
      <div class="text-[#aaa] text-sm font-sans">{{ error.statusMessage || error.message || t('common.somethingWrong') }}</div>
      <div class="flex items-center justify-center gap-3 mt-4">
        <NuxtLink to="/terminal" class="text-[#00c853] hover:underline text-sm font-sans">{{ t('common.backToTerminal') }}</NuxtLink>
        <span class="text-[#333]">|</span>
        <button class="text-[#00c853] hover:underline text-sm font-sans cursor-pointer" @click="retry">{{ t('common.retry') }}</button>
      </div>
    </div>
  </div>
</template>
