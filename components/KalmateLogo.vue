<template>
  <span class="inline-flex items-center gap-2.5">
    <svg :width="size" :height="size" viewBox="0 0 48 48" class="flex-none" aria-hidden="true">
      <clipPath :id="clip"><rect width="48" height="48" rx="13" /></clipPath>
      <g :clip-path="`url(#${clip})`">
        <rect width="48" height="48" class="logo-sky" />
        <path d="M-1 30L10 19L17 25L30 8L49 27V49H-1Z" fill="#D67B45" />
        <path d="M-1 33H49V49H-1Z" fill="#552611" />
        <path d="M-1 33H13L17.5 26.5L22.5 42L28 18L32.5 37L35.5 33H49" fill="none" stroke="#FBEDE6" stroke-width="3.4" stroke-linejoin="round" stroke-linecap="round" />
      </g>
    </svg>
    <span v-if="word" class="font-display text-2xl font-black leading-none tracking-[-0.03em] text-ink">{{ NAME }}</span>
  </span>
</template>

<script setup lang="ts">
withDefaults(defineProps<{ size?: number; word?: boolean }>(), { size: 32, word: true })
const clip = useId()
const NAME = 'kalmate'
</script>

<style scoped>
.logo-sky {
  fill: rgb(var(--c-far));
}
</style>
