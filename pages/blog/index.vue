<template>
  <div class="min-h-screen bg-[#0a0a0a]">
    <Header />

    <main class="max-w-4xl mx-auto px-6 pt-24 pb-24">
      <h1 class="text-4xl md:text-5xl font-bold text-white mb-4">{{ $t('blog.title') }}</h1>
      <p class="text-[#888] text-lg mb-12">{{ $t('blog.tagline') }}</p>

      <div class="space-y-8">
        <article v-for="post in posts" :key="post.slug" class="bg-[#111] border border-[#222] rounded-2xl p-8 hover:border-[#00c853]/30 transition-all">
          <div class="flex items-center gap-3 text-xs text-[#888] mb-3">
            <span>{{ formatBlogDate(post.date, locale) }}</span>
            <span class="w-1 h-1 rounded-full bg-[#555]" />
            <span class="text-[#00c853]">{{ $t(`blog.categories.${post.category}`) }}</span>
          </div>
          <h2 class="text-2xl font-bold text-white mb-3">
            <NuxtLink :to="`/blog/${post.slug}`" class="hover:text-[#00c853] transition-colors">
              {{ $t(`blog.posts.${post.slug}.title`) }}
            </NuxtLink>
          </h2>
          <p class="text-[#ccc] leading-relaxed mb-4">{{ $t(`blog.posts.${post.slug}.excerpt`) }}</p>
          <NuxtLink :to="`/blog/${post.slug}`" class="text-[#00c853] text-sm font-medium hover:underline">
            {{ $t('blog.readMore') }}
          </NuxtLink>
        </article>
      </div>
    </main>

    <AppFooter />
  </div>
</template>

<script setup lang="ts">
import { blogPosts, formatBlogDate } from '~/utils/blog'

definePageMeta({ layout: 'landing' })

const { t, locale } = useI18n()

const now = new Date()
const posts = blogPosts
  .filter(p => new Date(p.date) <= now)
  .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())

useHead(() => ({
  title: t('blog.metaTitle'),
  meta: [
    { name: 'description', content: t('blog.metaDescription') },
    { name: 'keywords', content: t('blog.keywords') },
  ],
}))
</script>
