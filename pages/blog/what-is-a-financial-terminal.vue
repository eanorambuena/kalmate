<template>
  <BlogArticle slug="what-is-a-financial-terminal">
    <component :is="body" />
  </BlogArticle>
</template>

<script setup lang="ts">
import En from '~/components/blog/what-is-a-financial-terminal/En.vue'
import Es from '~/components/blog/what-is-a-financial-terminal/Es.vue'
import Pt from '~/components/blog/what-is-a-financial-terminal/Pt.vue'

definePageMeta({ layout: 'landing' })

const { locale } = useI18n()
const bodies = { en: En, es: Es, pt: Pt } as const
const body = computed(() => bodies[locale.value as keyof typeof bodies] ?? En)
</script>
