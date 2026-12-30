<script setup lang="ts">
import { useToast } from '../composables/useToast'

const { toasts, remove } = useToast()
</script>

<template>
  <div class="fixed bottom-24 md:bottom-6 left-1/2 -translate-x-1/2 z-[9999] flex flex-col gap-2 items-center pointer-events-none">
    <TransitionGroup name="fade">
      <div
        v-for="t in toasts"
        :key="t.id"
        role="alert"
        aria-live="assertive"
        class="pointer-events-auto px-4 py-2.5 rounded-2xl text-sm font-bold shadow-2xl border animate-slide-up max-w-[90vw]"
        :class="{
          'bg-panel text-up border-up/40': t.type === 'success',
          'bg-panel text-down border-down/40': t.type === 'error',
          'bg-panel text-ink border-line': t.type === 'info',
        }"
      >
        <div class="flex items-center gap-2">
          <span class="text-lg leading-none" aria-hidden="true">{{ t.type === 'success' ? '✓' : t.type === 'error' ? '✗' : 'i' }}</span>
          <span>{{ t.message }}</span>
          <button class="ml-2 opacity-50 hover:opacity-100 transition-opacity text-xs" @click="remove(t.id)" :aria-label="$t('common.dismiss')">✕</button>
        </div>
      </div>
    </TransitionGroup>
  </div>
</template>
