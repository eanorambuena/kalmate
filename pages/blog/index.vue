<template>
  <TextPage :title="$t('blog.title')" :lead="$t('blog.tagline')" scene="blog">
    <article v-for="post in posts" :key="post.slug" class="group relative border-t border-line py-6 first:border-t-0 first:pt-0 sm:flex sm:gap-6">
      <MountainChart class="mb-3 h-28 w-full flex-none overflow-hidden rounded-2xl bg-raised sm:mb-0 sm:h-32 sm:w-48" v-bind="sampleView(post.slug)" mini :ground="0.72" />
      <div>
        <p class="text-[0.9375rem] text-mute">{{ formatBlogDate(post.date, locale) }} · {{ $t(`blog.categories.${post.category}`) }}</p>
        <h2 class="mt-0.5 text-balance text-2xl font-extrabold leading-tight tracking-[-0.02em] text-ink">
          <NuxtLink :to="`/blog/${post.slug}`" class="underline-offset-4 after:absolute after:inset-0 after:content-[''] group-hover:underline">{{ $t(`blog.posts.${post.slug}.title`) }}</NuxtLink>
        </h2>
        <p class="mt-1.5 text-base leading-relaxed text-soft">{{ $t(`blog.posts.${post.slug}.excerpt`) }}</p>
      </div>
    </article>
  </TextPage>
</template>

<script setup lang="ts">
import { blogPosts, formatBlogDate, sortPostsByDateDesc } from '~/utils/blog'
import { sampleView } from '~/utils/landingSample'
import { canonicalUrl } from '~/utils/seo'

definePageMeta({ layout: 'landing' })

const { t, locale } = useI18n()

const now = new Date()
const posts = sortPostsByDateDesc(blogPosts.filter(p => new Date(p.date) <= now))

usePageSeo('blog', {
  title: () => t('blog.metaTitle'),
  description: () => t('blog.metaDescription'),
  breadcrumbs: [{ name: 'seo.breadcrumbs.blog', path: '/blog' }],
  jsonLd: () => [{
    '@context': 'https://schema.org',
    '@type': 'Blog',
    name: t('blog.title'),
    url: canonicalUrl('/blog'),
    inLanguage: locale.value,
    blogPost: posts.map(p => ({ '@type': 'BlogPosting', headline: t(`blog.posts.${p.slug}.title`), url: canonicalUrl(`/blog/${p.slug}`), datePublished: p.date })),
  }],
})
</script>
