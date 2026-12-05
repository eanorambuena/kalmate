<template>
  <BlogArticle slug="first-pipeline-tutorial">
    <component :is="body" />
  </BlogArticle>
</template>

<script setup lang="ts">
import En from '~/components/blog/first-pipeline-tutorial/En.vue'
import Es from '~/components/blog/first-pipeline-tutorial/Es.vue'
import Pt from '~/components/blog/first-pipeline-tutorial/Pt.vue'

definePageMeta({ layout: 'landing' })

const { locale } = useI18n()
const bodies = { en: En, es: Es, pt: Pt } as const
const body = computed(() => bodies[locale.value as keyof typeof bodies] ?? En)
</script>
