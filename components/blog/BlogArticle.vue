<template>
  <TextPage :title="$t(`blog.posts.${slug}.title`)" :title-id="`post-title-${slug}`" :scene="slug">
    <template #above>
      <p class="flex min-h-[2.75rem] flex-wrap items-center gap-x-3 text-[0.9375rem] text-mute">
        <NuxtLink to="/blog" class="inline-flex min-h-[2.75rem] items-center font-bold text-accent underline-offset-4 hover:underline">{{ $t('blog.back') }}</NuxtLink>
        <time :datetime="post?.date">{{ date }}</time>
        <span>{{ $t(`blog.categories.${post?.category}`) }}</span>
      </p>
    </template>

    <article :aria-labelledby="`post-title-${slug}`">
      <slot />

      <aside class="mt-14 overflow-hidden rounded-[1.5rem] bg-earth p-6 text-cream sm:p-8" data-testid="blog-cta" :aria-label="$t('blog.cta.title')">
        <h2 class="text-2xl font-extrabold tracking-[-0.02em]">{{ $t('blog.cta.title') }}</h2>
        <p class="mt-1.5 text-base text-dust">{{ $t('blog.cta.text') }}</p>
        <NuxtLink to="/terminal/pipeline" class="btn-earth mt-4">{{ $t('blog.cta.pipeline') }}</NuxtLink>
        <p class="mt-4 text-sm text-dust">{{ $t('blog.cta.disclaimer') }}</p>
      </aside>

      <nav v-if="related.length" :aria-label="$t('blog.related')" class="mt-12" data-testid="blog-related">
        <h2 class="text-2xl font-extrabold tracking-[-0.02em] text-ink">{{ $t('blog.related') }}</h2>
        <ul class="mt-3">
          <li v-for="r in related" :key="r.slug" class="border-t border-line">
            <NuxtLink :to="`/blog/${r.slug}`" class="flex min-h-[4rem] items-center gap-4 py-2 text-lg font-bold leading-snug text-ink underline-offset-4 hover:underline">
              <MountainChart class="h-11 w-16 flex-none overflow-hidden rounded-lg bg-raised" v-bind="sampleView(r.slug, 40)" mini />
              {{ $t(`blog.posts.${r.slug}.title`) }}
            </NuxtLink>
          </li>
        </ul>
      </nav>
    </article>
  </TextPage>
</template>

<script setup lang="ts">
import { blogPosts, formatBlogDate } from '~/utils/blog'
import { sampleView } from '~/utils/landingSample'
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
