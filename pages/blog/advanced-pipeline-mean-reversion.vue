<template>
  <BlogArticle slug="advanced-pipeline-mean-reversion">
    <component :is="body" />
  </BlogArticle>
</template>

<script setup lang="ts">
definePageMeta({ layout: 'landing' })

// Each language body is a separate chunk; only the active locale is downloaded.
const bodies = {
  en: defineAsyncComponent(() => import('~/components/blog/advanced-pipeline-mean-reversion/En.vue')),
  es: defineAsyncComponent(() => import('~/components/blog/advanced-pipeline-mean-reversion/Es.vue')),
  pt: defineAsyncComponent(() => import('~/components/blog/advanced-pipeline-mean-reversion/Pt.vue')),
} as const

const { locale } = useI18n()
const body = computed(() => bodies[locale.value as keyof typeof bodies] ?? bodies.en)
</script>
