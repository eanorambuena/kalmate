<template>
  <BlogArticle slug="pipeline-nodes-reference">
    <component :is="body" />
  </BlogArticle>
</template>

<script setup lang="ts">
import En from '~/components/blog/pipeline-nodes-reference/En.vue'
import Es from '~/components/blog/pipeline-nodes-reference/Es.vue'
import Pt from '~/components/blog/pipeline-nodes-reference/Pt.vue'

definePageMeta({ layout: 'landing' })

const { locale } = useI18n()
const bodies = { en: En, es: Es, pt: Pt } as const
const body = computed(() => bodies[locale.value as keyof typeof bodies] ?? En)
</script>
