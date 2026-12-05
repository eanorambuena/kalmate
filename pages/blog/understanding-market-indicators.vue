<template>
  <BlogArticle slug="understanding-market-indicators">
    <component :is="body" />
  </BlogArticle>
</template>

<script setup lang="ts">
import En from '~/components/blog/understanding-market-indicators/En.vue'
import Es from '~/components/blog/understanding-market-indicators/Es.vue'
import Pt from '~/components/blog/understanding-market-indicators/Pt.vue'

definePageMeta({ layout: 'landing' })

const { locale } = useI18n()
const bodies = { en: En, es: Es, pt: Pt } as const
const body = computed(() => bodies[locale.value as keyof typeof bodies] ?? En)
</script>
