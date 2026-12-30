<template>
  <button
    type="button"
    class="flex h-11 w-11 items-center justify-center rounded-xl text-ink hover:bg-ink/5"
    :aria-label="label"
    :title="label"
    data-testid="theme-toggle"
    @click="toggle"
  >
    <component :is="theme === 'night' ? Sun : Moon" class="h-[1.375rem] w-[1.375rem]" aria-hidden="true" />
  </button>
</template>

<script setup lang="ts">
import { Moon, Sun } from '@lucide/vue'

const { t } = useI18n()
const { theme, toggle } = useTheme()
const label = computed(() => t(theme.value === 'night' ? 'header.toDay' : 'header.toNight'))
</script>
