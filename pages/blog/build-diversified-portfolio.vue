<template>
  <BlogArticle slug="build-diversified-portfolio">
    <component :is="body" />
  </BlogArticle>
</template>

<script setup lang="ts">
import En from '~/components/blog/build-diversified-portfolio/En.vue'
import Es from '~/components/blog/build-diversified-portfolio/Es.vue'
import Pt from '~/components/blog/build-diversified-portfolio/Pt.vue'

definePageMeta({ layout: 'landing' })

const { locale } = useI18n()
const bodies = { en: En, es: Es, pt: Pt } as const
const body = computed(() => bodies[locale.value as keyof typeof bodies] ?? En)
</script>
