<script setup lang="ts">
const { t, locale } = useI18n()
definePageMeta({ layout: 'landing' })

import { canonicalUrl } from '../utils/seo'
import { blogPosts as allPosts, formatBlogDate, sortPostsByDateDesc } from '../utils/blog'

const canonical = canonicalUrl('/')

// SoftwareApplication lists only the Free offer (its price is fixed); Pro pricing can change by gateway.
// FAQPage mirrors the FAQ rendered below (same keys as `faqKeys`).
usePageSeo('index', {
  canonical,
  jsonLd: () => [
    {
      '@context': 'https://schema.org',
      '@type': 'SoftwareApplication',
      name: 'Kalmate',
      url: canonical,
      applicationCategory: 'FinanceApplication',
      operatingSystem: 'Web',
      description: t('seo.index.description'),
      offers: { '@type': 'Offer', name: t('landing.plans.free.name'), price: '0', priceCurrency: 'USD' },
    },
    {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: ['free', 'pro', 'cancel', 'advice', 'data', 'account'].map(q => ({
        '@type': 'Question',
        name: t(`landing.faq.${q}.q`),
        acceptedAnswer: { '@type': 'Answer', text: t(`landing.faq.${q}.a`) },
      })),
    },
  ],
})

const { el: featuresEl, visible: featuresVisible } = useScrollReveal(0.1, 100)
const { el: techEl, visible: techVisible } = useScrollReveal(0.2, 200)
const { el: blogEl, visible: blogVisible } = useScrollReveal(0.3, 100)

const features = [
  { icon: '<svg class="w-6 h-6 text-[#00c853]" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"/></svg>', key: 'market' },
  { icon: '<svg class="w-6 h-6 text-[#00c853]" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M16 8v8m-4-5v5m-4-2v2m-2 4h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"/></svg>', key: 'portfolio' },
  { icon: '<svg class="w-6 h-6 text-[#00c853]" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"/></svg>', key: 'alerts' },
  { icon: '<svg class="w-6 h-6 text-[#00c853]" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z"/></svg>', key: 'screener' },
  { icon: '<svg class="w-6 h-6 text-[#00c853]" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M7 12l3-3 3 3 4-4M8 21l4-4 4 4M3 4h18M4 4h16v12a1 1 0 01-1 1H5a1 1 0 01-1-1V4z"/></svg>', key: 'charts' },
  { icon: '<svg class="w-6 h-6 text-[#00c853]" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M19 20H5a2 2 0 01-2-2V6a2 2 0 012-2h10a2 2 0 012 2v1m2 13a2 2 0 01-2-2V7m2 13a2 2 0 002-2V9a2 2 0 00-2-2h-2m-4-3H9M7 16h6M7 8h6v4H7V8z"/></svg>', key: 'news' },
]

const tech = ['Nuxt 4', 'Vue 3', 'TypeScript', 'Tailwind CSS', 'TradingView Charts', 'Yahoo Finance API', 'Cloudflare Pages', 'Nitro Server']

// Landing teaser: the four posts below, in this order; every visible string comes from the `blog` namespace.
const LANDING_SLUGS = ['what-is-a-financial-terminal', 'understanding-market-indicators', 'build-diversified-portfolio', 'first-pipeline-tutorial']
const blogPosts = sortPostsByDateDesc(LANDING_SLUGS.map(slug => allPosts.find(p => p.slug === slug)!))

const { user } = useAccount()
// Signed-in visitors already have an account, so the primary CTA takes them to their workspace instead of sign-up.
const primaryTo = computed(() => user.value ? '/terminal/portfolio' : '/login?mode=register')
const primaryLabel = computed(() => user.value ? t('landing.cta.workspace') : t('landing.cta.signup'))
const plansTo = computed(() => user.value ? '/terminal/pricing' : '/login?mode=register')

const faqKeys = ['free', 'pro', 'cancel', 'advice', 'data', 'account']

const titleWords = computed(() => t('landing.title').split(' '))
</script>

<template>
  <div class="min-h-screen bg-[#0a0a0a]">
    <Header />

    <main class="focus:outline-none">
    <section class="min-h-[90vh] py-24 flex items-center relative overflow-hidden">
      <div class="absolute inset-0 bg-gradient-to-br from-[#00c853]/5 via-transparent to-[#2979ff]/5" />
      <div class="max-w-6xl mx-auto px-6 relative z-10">
        <div class="max-w-3xl">
          <div data-testid="landing-kicker" class="text-[#00c853] text-sm font-mono tracking-widest mb-6 animate-fade-in-down">{{ $t('landing.kicker') }}</div>
          <h1 data-testid="landing-title" class="text-4xl sm:text-5xl md:text-7xl font-bold text-white leading-tight mb-6">
            <template v-for="(word, i) in titleWords" :key="i">
              <span
                class="inline-block animate-word-stagger"
                :class="{ 'bg-clip-text text-transparent bg-gradient-to-r from-[#00c853] to-[#2979ff]': i >= titleWords.length - 3 }"
                :style="{ animationDelay: `${i * 0.1}s` }"
              >{{ word }}</span>{{ i < titleWords.length - 1 ? ' ' : '' }}
            </template>
          </h1>
          <p class="text-[#ccc] text-lg md:text-xl leading-relaxed mb-8 max-w-xl animate-fade-in-up" style="animation-delay: 0.5s">
            {{ $t('landing.subtitle') }}
          </p>
          <div class="animate-fade-in-up flex flex-col items-start gap-4" style="animation-delay: 0.7s">
            <div class="flex flex-col sm:flex-row sm:items-center gap-3 w-full sm:w-auto">
              <NuxtLink
                :to="primaryTo"
                data-testid="landing-primary-cta"
                class="inline-flex justify-center items-center gap-2 bg-[#00c853] text-black font-bold px-8 py-3.5 rounded-lg hover:bg-[#00e060] transition-colors text-sm tracking-wide whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-[#00c853] focus-visible:ring-offset-2 focus-visible:ring-offset-black"
              >
                {{ primaryLabel }}
              </NuxtLink>
              <a href="/terminal" class="inline-flex justify-center items-center gap-2 text-[#ccc] hover:text-white underline underline-offset-4 decoration-[#555] px-2 py-3 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-[#ccc] rounded">
                {{ $t('landing.cta.terminal') }}
              </a>
            </div>
            <ul class="flex flex-col sm:flex-row sm:flex-wrap gap-x-5 gap-y-1.5 text-xs text-[#bbb]" data-testid="landing-reassurance">
              <li v-for="k in ['free', 'noCard', 'trial']" :key="k" class="flex items-center gap-1.5">
                <span class="text-[#00c853]" aria-hidden="true">✓</span>{{ $t(`landing.reassure.${k}`) }}
              </li>
            </ul>
            <p class="text-xs text-[#999] max-w-xl">
              {{ $t('landing.heroDisclaimer') }}
              <NuxtLink to="/disclaimer" class="underline underline-offset-2 hover:text-[#ccc]">{{ $t('landing.disclaimerLink') }}</NuxtLink>
            </p>
            <div class="flex flex-wrap gap-x-5 gap-y-2 text-xs font-mono tracking-wider">
              <a href="/terminal/pipeline" class="text-[#ccc] hover:text-white">{{ $t('landing.cta.pipelines') }}</a>
              <a href="/terminal/stock/AAPL" class="text-[#ccc] hover:text-white">{{ $t('landing.cta.sample') }}</a>
            </div>
          </div>
        </div>
      </div>
      <div class="absolute right-0 top-1/2 -translate-y-1/2 w-96 h-96 bg-[#00c853]/10 rounded-full blur-3xl pointer-events-none animate-pulse-slow" />
    </section>

    <section id="features" class="py-32 px-6" ref="featuresEl">
      <div class="max-w-6xl mx-auto">
        <div class="text-center mb-20" :class="featuresVisible ? 'animate-fade-in-up' : 'opacity-0'">
          <p class="text-[#00c853] text-sm font-mono tracking-widest mb-4">{{ $t('landing.featuresKicker') }}</p>
          <h2 class="text-4xl md:text-5xl font-bold text-white">{{ $t('landing.featuresTitle') }}</h2>
          <p class="text-[#ccc] mt-4 max-w-lg mx-auto">{{ $t('landing.featuresSub') }}</p>
        </div>
        <div class="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div v-for="(f, i) in features" :key="f.key"
            class="bg-[#111] border border-[#222] rounded-2xl p-8 hover:border-[#00c853]/30 transition-all duration-300"
            :class="featuresVisible ? 'animate-fade-in-up' : 'opacity-0'"
            :style="{ animationDelay: `${0.1 + i * 0.1}s` }"
          >
            <div class="w-12 h-12 rounded-xl bg-[#00c853]/10 flex items-center justify-center mb-5" v-html="f.icon" />
            <h3 class="text-white font-bold text-lg mb-3">{{ $t(`landing.features.${f.key}.title`) }}</h3>
            <p class="text-[#ccc] text-sm leading-relaxed">{{ $t(`landing.features.${f.key}.desc`) }}</p>
          </div>
        </div>
      </div>
    </section>

    <section id="plans" class="py-24 px-6" data-testid="landing-plans">
      <div class="max-w-4xl mx-auto">
        <div class="text-center mb-10">
          <p class="text-[#00c853] text-sm font-mono tracking-widest mb-4">{{ $t('landing.pricingKicker') }}</p>
          <h2 class="text-3xl md:text-4xl font-bold text-white mb-4">{{ $t('landing.pricingTitle') }}</h2>
          <p class="text-[#ccc] max-w-xl mx-auto">{{ $t('landing.pricingSub') }}</p>
        </div>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
          <div v-for="plan in (['free', 'pro'] as const)" :key="plan"
            class="bg-[#111] border rounded-2xl p-6 sm:p-8"
            :class="plan === 'pro' ? 'border-[#ff69b4]/40' : 'border-[#222]'"
            :data-testid="`landing-plan-${plan}`"
          >
            <h3 class="text-white font-bold text-lg">{{ $t(`landing.plans.${plan}.name`) }}</h3>
            <p class="mt-2 mb-1 text-3xl font-bold text-white">{{ $t(`landing.plans.${plan}.price`) }}</p>
            <p class="text-xs text-[#aaa] mb-5">{{ $t(`landing.plans.${plan}.note`) }}</p>
            <ul class="space-y-2 text-sm text-[#ccc]">
              <li v-for="n in 3" :key="n" class="flex gap-2">
                <span :class="plan === 'pro' ? 'text-[#ff69b4]' : 'text-[#00c853]'" aria-hidden="true">✓</span>
                {{ $t(`landing.plans.${plan}.f${n}`) }}
              </li>
            </ul>
          </div>
        </div>
        <div class="flex flex-col sm:flex-row items-center justify-center gap-3">
          <NuxtLink
            :to="plansTo"
            class="inline-flex justify-center w-full sm:w-auto items-center gap-2 bg-[#00c853] text-black px-8 py-3.5 rounded-lg hover:bg-[#00e060] transition-colors text-sm font-bold focus:outline-none focus-visible:ring-2 focus-visible:ring-[#00c853] focus-visible:ring-offset-2 focus-visible:ring-offset-black"
            data-testid="landing-get-pro"
          >
            {{ $t('landing.getPro') }}
          </NuxtLink>
          <NuxtLink
            to="/terminal/pricing"
            class="inline-flex items-center gap-2 text-[#ccc] hover:text-white underline underline-offset-4 decoration-[#555] px-2 py-3 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-[#ccc] rounded"
            data-testid="landing-see-pricing"
          >
            {{ $t('landing.seePricing') }}
          </NuxtLink>
        </div>
      </div>
    </section>

    <section id="faq" class="py-24 px-6" data-testid="landing-faq">
      <div class="max-w-3xl mx-auto">
        <h2 class="text-3xl md:text-4xl font-bold text-white text-center mb-10">{{ $t('landing.faqTitle') }}</h2>
        <div class="space-y-3">
          <details v-for="q in faqKeys" :key="q" class="group bg-[#111] border border-[#222] rounded-xl px-5 py-4 open:border-[#333]">
            <summary class="cursor-pointer list-none flex justify-between items-center gap-4 text-white font-medium focus:outline-none focus-visible:ring-2 focus-visible:ring-[#00c853] rounded">
              {{ $t(`landing.faq.${q}.q`) }}
              <span class="text-[#00c853] transition-transform group-open:rotate-45" aria-hidden="true">+</span>
            </summary>
            <p class="mt-3 text-sm text-[#ccc] leading-relaxed">{{ $t(`landing.faq.${q}.a`) }}</p>
          </details>
        </div>
      </div>
    </section>

    <section id="tech" class="py-32 px-6 bg-[#060606]" ref="techEl">
      <div class="max-w-6xl mx-auto">
        <div class="text-center mb-20" :class="techVisible ? 'animate-fade-in-up' : 'opacity-0'">
          <p class="text-[#00c853] text-sm font-mono tracking-widest mb-4">{{ $t('landing.techKicker') }}</p>
          <h2 class="text-4xl md:text-5xl font-bold text-white">{{ $t('landing.techTitle') }}</h2>
        </div>
        <div class="flex flex-wrap justify-center gap-4">
          <span v-for="(t, i) in tech" :key="t"
            class="px-6 py-3 bg-[#111] border border-[#222] rounded-full text-[#ccc] text-sm"
            :class="techVisible ? 'animate-fade-in-up' : 'opacity-0'"
            :style="{ animationDelay: `${i * 0.08}s` }"
          >{{ t }}</span>
        </div>
      </div>
    </section>

    <section id="blog" class="py-32 px-6" ref="blogEl">
      <div class="max-w-6xl mx-auto">
        <div class="text-center mb-20" :class="blogVisible ? 'animate-fade-in-up' : 'opacity-0'">
          <p class="text-[#00c853] text-sm font-mono tracking-widest mb-4">{{ $t('landing.blogKicker') }}</p>
          <h2 class="text-4xl md:text-5xl font-bold text-white">{{ $t('landing.blogTitle') }}</h2>
          <p class="text-[#ccc] mt-4 max-w-lg mx-auto">{{ $t('landing.blogSub') }}</p>
        </div>
        <div class="grid grid-cols-1 md:grid-cols-3 gap-6">
          <article v-for="(post, i) in blogPosts" :key="post.slug"
            class="relative bg-[#111] border border-[#222] rounded-2xl p-8 hover:border-[#00c853]/30 transition-all duration-300"
            :style="{ animationDelay: `${0.1 + i * 0.1}s` }"
          >
            <div class="flex items-center gap-3 text-xs text-[#888] mb-3">
              <span>{{ formatBlogDate(post.date, locale) }}</span>
              <span class="w-1 h-1 rounded-full bg-[#555]" />
              <span class="text-[#00c853]">{{ $t(`blog.categories.${post.category}`) }}</span>
            </div>
            <h3 class="text-xl font-bold text-white mb-3">
              <a :href="`/blog/${post.slug}`" class="hover:text-[#00c853] transition-colors after:absolute after:inset-0 after:content-['']">
                {{ $t(`blog.posts.${post.slug}.title`) }}
              </a>
            </h3>
            <p class="text-[#ccc] text-sm leading-relaxed mb-4">{{ $t(`blog.posts.${post.slug}.excerpt`) }}</p>
            <span class="text-[#00c853] text-sm font-medium" aria-hidden="true">
              {{ $t('landing.readMore') }}
            </span>
          </article>
        </div>
        <div class="text-center mt-12">
          <a href="/blog" class="inline-flex items-center gap-2 border border-[#333] text-[#ccc] px-8 py-3.5 rounded-lg hover:border-[#555] transition-colors text-sm">
            {{ $t('landing.viewAll') }}
          </a>
        </div>
      </div>
    </section>

    <section class="py-24 px-6 border-t border-[#1a1a1a]" data-testid="landing-final-cta">
      <div class="max-w-2xl mx-auto text-center">
        <h2 class="text-3xl md:text-4xl font-bold text-white mb-4">{{ $t('landing.finalTitle') }}</h2>
        <p class="text-[#ccc] mb-8">{{ $t('landing.finalSub') }}</p>
        <NuxtLink
          :to="primaryTo"
          class="inline-flex justify-center w-full sm:w-auto items-center gap-2 bg-[#00c853] text-black font-bold px-8 py-3.5 rounded-lg hover:bg-[#00e060] transition-colors text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-[#00c853] focus-visible:ring-offset-2 focus-visible:ring-offset-black"
        >
          {{ primaryLabel }}
        </NuxtLink>
        <p class="mt-4 text-xs text-[#999]">{{ $t('landing.heroDisclaimer') }}</p>
      </div>
    </section>
    </main>

    <AppFooter />
  </div>
</template>

<style scoped>
@keyframes word-stagger {
  from { opacity: 0; filter: blur(4px); transform: translateY(10px); }
  to { opacity: 1; filter: blur(0px); transform: translateY(0); }
}
@keyframes fade-in-up {
  from { opacity: 0; transform: translateY(30px); }
  to { opacity: 1; transform: translateY(0); }
}
@keyframes fade-in-down {
  from { opacity: 0; transform: translateY(-10px); }
  to { opacity: 1; transform: translateY(0); }
}
@keyframes pulse-slow {
  0%, 100% { opacity: 0.3; }
  50% { opacity: 0.6; }
}
.animate-word-stagger {
  animation: word-stagger 0.35s ease-out both;
}
.animate-fade-in-up {
  animation: fade-in-up 0.7s ease-out both;
}
.animate-fade-in-down {
  animation: fade-in-down 0.7s ease-out both;
}
.animate-pulse-slow {
  animation: pulse-slow 4s ease-in-out infinite;
}
</style>
