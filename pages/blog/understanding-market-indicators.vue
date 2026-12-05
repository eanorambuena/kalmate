<template>
  <BlogArticle slug="understanding-market-indicators">
    <component :is="body" />
  </BlogArticle>
</template>

<script setup lang="ts">
definePageMeta({ layout: 'landing' })

// Each language body is a separate chunk; only the active locale is downloaded.
const bodies = {
  en: defineAsyncComponent(() => import('~/components/blog/understanding-market-indicators/En.vue')),
  es: defineAsyncComponent(() => import('~/components/blog/understanding-market-indicators/Es.vue')),
  pt: defineAsyncComponent(() => import('~/components/blog/understanding-market-indicators/Pt.vue')),
} as const

const { locale } = useI18n()
const body = computed(() => bodies[locale.value as keyof typeof bodies] ?? bodies.en)
</script>
