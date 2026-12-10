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

        <nav v-if="related.length" :aria-label="$t('blog.related')" class="mt-16 pt-8 border-t border-[#222]" data-testid="blog-related">
          <h2 class="text-xl font-bold text-white mb-4">{{ $t('blog.related') }}</h2>
          <ul class="space-y-3">
            <li v-for="r in related" :key="r.slug">
              <NuxtLink :to="`/blog/${r.slug}`" class="text-[#00c853] hover:underline">{{ $t(`blog.posts.${r.slug}.title`) }}</NuxtLink>
            </li>
          </ul>
          <NuxtLink to="/terminal/pipeline" class="inline-block mt-6 text-sm text-[#ccc] hover:text-white">{{ $t('blog.tryPipeline') }}</NuxtLink>
        </nav>
      </article>
    </main>

    <AppFooter />
  </div>
</template>

<script setup lang="ts">
import { blogPosts, formatBlogDate } from '~/utils/blog'
import { canonicalUrl, OG_IMAGE, SITE_URL } from '~/utils/seo'

const props = defineProps<{ slug: string }>()
const { t, locale } = useI18n()

const post = blogPosts.find(p => p.slug === props.slug)
// Up to three other published posts, same category first, for internal linking.
const related = (() => {
  const now = new Date()
  const others = blogPosts.filter(p => p.slug !== props.slug && new Date(`${p.date}T00:00:00Z`) <= now)
  return [...others.filter(p => p.category === post?.category), ...others.filter(p => p.category !== post?.category)].slice(0, 3)
})()
const date = computed(() => (post ? formatBlogDate(post.date, locale.value) : ''))

const path = `/blog/${props.slug}`
usePageSeo('blog', {
  type: 'article',
  title: () => t(`blog.posts.${props.slug}.metaTitle`),
  description: () => t(`blog.posts.${props.slug}.metaDescription`),
  breadcrumbs: [{ name: 'seo.breadcrumbs.blog', path: '/blog' }, { name: t(`blog.posts.${props.slug}.title`), path }],
  jsonLd: () => [{
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: t(`blog.posts.${props.slug}.title`),
    description: t(`blog.posts.${props.slug}.metaDescription`),
    datePublished: post?.date,
    dateModified: post?.date,
    inLanguage: locale.value,
    image: OG_IMAGE,
    mainEntityOfPage: canonicalUrl(path),
    author: { '@type': 'Person', name: 'Emmanuel Norambuena' },
    publisher: { '@id': `${SITE_URL}/#organization` },
  }],
  extra: () => (post ? { meta: [{ key: 'article:published_time', property: 'article:published_time', content: post.date }] } : {}),
})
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
