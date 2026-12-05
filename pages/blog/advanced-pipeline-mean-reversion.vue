<template>
  <BlogArticle slug="advanced-pipeline-mean-reversion">
    <component :is="body" />
  </BlogArticle>
</template>

<script setup lang="ts">
import En from '~/components/blog/advanced-pipeline-mean-reversion/En.vue'
import Es from '~/components/blog/advanced-pipeline-mean-reversion/Es.vue'
import Pt from '~/components/blog/advanced-pipeline-mean-reversion/Pt.vue'

definePageMeta({ layout: 'landing' })

const { locale } = useI18n()
const bodies = { en: En, es: Es, pt: Pt } as const
const body = computed(() => bodies[locale.value as keyof typeof bodies] ?? En)
</script>
