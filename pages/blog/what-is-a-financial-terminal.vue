<template>
  <BlogArticle slug="what-is-a-financial-terminal">
    <component :is="body" />
  </BlogArticle>
</template>

<script setup lang="ts">
definePageMeta({ layout: 'landing' })

// Each language body is a separate chunk; only the active locale is downloaded.
const bodies = {
  en: defineAsyncComponent(() => import('~/components/blog/what-is-a-financial-terminal/En.vue')),
  es: defineAsyncComponent(() => import('~/components/blog/what-is-a-financial-terminal/Es.vue')),
  pt: defineAsyncComponent(() => import('~/components/blog/what-is-a-financial-terminal/Pt.vue')),
} as const

const { locale } = useI18n()
const body = computed(() => bodies[locale.value as keyof typeof bodies] ?? bodies.en)
</script>
