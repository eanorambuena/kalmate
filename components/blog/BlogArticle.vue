<template>
  <div class="min-h-screen bg-[#0a0a0a]">
    <Header />

    <main class="max-w-3xl mx-auto px-4 sm:px-6 pt-8 sm:pt-12 pb-24">
      <article class="blog-article text-[17px] leading-[1.75]" :aria-labelledby="`post-title-${slug}`">
        <div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#999] mb-4">
          <NuxtLink to="/blog" class="hover:text-white transition-colors">{{ $t('blog.back') }}</NuxtLink>
          <span class="w-1 h-1 rounded-full bg-[#555]" aria-hidden="true" />
          <time :datetime="post?.date">{{ date }}</time>
          <span class="w-1 h-1 rounded-full bg-[#555]" aria-hidden="true" />
          <span class="text-[#00c853]">{{ $t(`blog.categories.${post?.category}`) }}</span>
        </div>

        <h1 :id="`post-title-${slug}`" class="text-3xl sm:text-4xl md:text-5xl font-bold text-white mb-6 leading-tight text-balance">{{ $t(`blog.posts.${slug}.title`) }}</h1>

        <slot />

        <aside class="mt-12 rounded-2xl border border-[#00c853]/30 bg-[#0f1a12] p-6" data-testid="blog-cta" :aria-label="$t('blog.cta.title')">
          <h2 class="text-white text-xl font-bold mb-2">{{ $t('blog.cta.title') }}</h2>
          <p class="text-[#bbb] text-sm mb-4">{{ $t('blog.cta.text') }}</p>
          <div class="flex flex-wrap gap-3">
            <NuxtLink to="/terminal/pipeline" class="inline-flex items-center rounded-lg bg-[#00c853] px-4 py-2 text-sm font-bold text-black hover:bg-[#00e863]">{{ $t('blog.cta.pipeline') }}</NuxtLink>
            <NuxtLink to="/blog" class="inline-flex items-center rounded-lg border border-[#333] px-4 py-2 text-sm text-[#ccc] hover:text-white">{{ $t('blog.cta.more') }}</NuxtLink>
          </div>
          <p class="text-[#999] text-xs mt-4">{{ $t('blog.cta.disclaimer') }}</p>
        </aside>
      </article>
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

<style scoped>
/* Body copy at a comfortable size; headings keep the spacing the article bodies set. */
.blog-article :deep(.prose) {
  font-size: inherit;
  line-height: inherit;
}
.blog-article :deep(h2) {
  scroll-margin-top: 5rem;
}
</style>
