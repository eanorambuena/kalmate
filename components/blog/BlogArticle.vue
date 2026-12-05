<template>
  <div class="min-h-screen bg-[#0a0a0a]">
    <Header />

    <main class="max-w-3xl mx-auto px-6 pt-24 pb-24">
      <div class="flex items-center gap-3 text-xs text-[#888] mb-4">
        <NuxtLink to="/blog" class="hover:text-white transition-colors">{{ $t('blog.back') }}</NuxtLink>
        <span class="w-1 h-1 rounded-full bg-[#555]" />
        <span>{{ date }}</span>
        <span class="w-1 h-1 rounded-full bg-[#555]" />
        <span class="text-[#00c853]">{{ $t(`blog.categories.${post?.category}`) }}</span>
      </div>

      <h1 class="text-4xl md:text-5xl font-bold text-white mb-6">{{ $t(`blog.posts.${slug}.title`) }}</h1>

      <slot />
    </main>

    <AppFooter />
  </div>
</template>

<script setup lang="ts">
import { blogPosts, formatBlogDate } from '~/utils/blog'

const props = defineProps<{ slug: string }>()
const { t, locale } = useI18n()

const post = blogPosts.find(p => p.slug === props.slug)
const date = computed(() => (post ? formatBlogDate(post.date, locale.value) : ''))

useHead(() => ({
  title: t(`blog.posts.${props.slug}.metaTitle`),
  meta: [
    { name: 'description', content: t(`blog.posts.${props.slug}.metaDescription`) },
    { name: 'keywords', content: t(`blog.posts.${props.slug}.keywords`) },
  ],
}))
</script>
