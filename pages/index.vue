<script setup lang="ts">
const { t, locale } = useI18n()
definePageMeta({ layout: 'landing' })

import type { Component } from 'vue'
import { Bell, Briefcase, ChartCandlestick, Check, ListFilter, MountainSnow, Newspaper, Plus, Workflow } from '@lucide/vue'
import { canonicalUrl } from '../utils/seo'
import { fmtDate, fmtFixed, fmtSigned } from '../utils/format'
import { SAMPLE } from '../utils/landingSample'
import { bigMoves, tremorLevel } from '../utils/tremor'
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

const features: { key: string; icon: Component }[] = [
  { key: 'pipeline', icon: Workflow },
  { key: 'market', icon: MountainSnow },
  { key: 'portfolio', icon: Briefcase },
  { key: 'alerts', icon: Bell },
  { key: 'screener', icon: ListFilter },
  { key: 'charts', icon: ChartCandlestick },
  { key: 'news', icon: Newspaper },
]

// The hero draws a real year: how rare a big day was, and which one was the biggest.
const year = bigMoves(SAMPLE.prices)
const biggestDay = year.worstIndex + 1
const EXAMPLE_RATIO = 1.9
const heroDate = (iso: string) => fmtDate(`${iso}T12:00:00Z`, locale.value)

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
  <div class="min-h-screen bg-sky">
    <Header />

    <main class="focus:outline-none">
      <!-- Sky: the promise. Mountain: the trend. Below ground: the daily noise and the way in. -->
      <section class="paper relative flex min-h-[calc(100svh-3.75rem)] flex-col xl:min-h-[calc(100svh-4.5rem)]">
        <div class="relative z-10 px-5 pt-3 xl:absolute xl:left-0 xl:top-0 xl:px-12 xl:pt-8">
          <h1 data-testid="landing-title" class="max-w-[14ch] font-display text-[2.75rem] font-extrabold leading-[1.02] tracking-[-0.03em] text-ink sm:text-6xl xl:text-[5rem]">
            <template v-for="(word, i) in titleWords" :key="i">
              <span class="word inline-block" :style="{ animationDelay: `${i * 0.06}s` }">{{ word }}</span>{{ i < titleWords.length - 1 ? ' ' : '' }}
            </template>
          </h1>
          <p data-testid="landing-gain" class="mt-3 max-w-[27rem] text-pretty text-base font-medium text-ink sm:text-lg xl:mt-5 xl:text-xl">
            {{ $t('landing.gain') }}
          </p>
        </div>

        <MountainChart
          class="min-h-[17rem] flex-1 xl:mt-28 xl:min-h-[28rem]"
          :prices="SAMPLE.prices"
          :marks="[biggestDay]"
          :label="$t('landing.hero.chartAria')"
          :ground="0.73"
          far
        >
          <template #default="{ mountain }">
            <span class="absolute bottom-[31%] left-5 text-sm font-bold text-cream xl:left-auto xl:right-12 xl:text-base">{{ $t('landing.hero.mountain') }}</span>
            <span
              class="absolute -translate-y-1/2 whitespace-nowrap pl-3.5 text-sm font-bold text-glow xl:text-base"
              :style="{ left: `${mountain.points[biggestDay]!.x * 100}%`, top: `${mountain.points[biggestDay]!.moveY! * 100}%` }"
            >{{ $t('landing.hero.tremor', { move: fmtSigned(year.worst, locale, 2) }) }}</span>
          </template>
        </MountainChart>

        <div class="flex-none bg-earth px-5 pb-7 pt-4 text-cream xl:grid xl:grid-cols-[auto_minmax(0,1fr)] xl:gap-14 xl:px-12 xl:pb-9">
          <div class="flex flex-col gap-3 xl:order-1">
            <div class="flex flex-col gap-2.5 sm:flex-row">
              <NuxtLink :to="primaryTo" data-testid="landing-primary-cta" class="btn-earth">{{ primaryLabel }}</NuxtLink>
              <a href="/terminal" class="btn-earth-line">{{ $t('landing.cta.terminal') }}</a>
            </div>
            <ul class="flex flex-col gap-x-5 gap-y-1 text-[0.9375rem] sm:flex-row sm:flex-wrap xl:max-w-[34rem]" data-testid="landing-reassurance">
              <li v-for="k in ['free', 'noCard', 'trial']" :key="k" class="flex items-center gap-2">
                <Check class="h-4 w-4 flex-none" :stroke-width="3" aria-hidden="true" />{{ $t(`landing.reassure.${k}`) }}
              </li>
            </ul>
          </div>
          <div class="mt-4 max-w-[46rem] xl:order-2 xl:mt-0">
            <p class="text-base font-bold">{{ $t('landing.hero.fact', { count: year.count, days: year.days }) }}</p>
            <p class="mt-1 text-sm text-dust">
              {{ $t('landing.hero.dates', { from: heroDate(SAMPLE.from), to: heroDate(SAMPLE.to) }) }}
              {{ $t('landing.heroDisclaimer') }}
              <NuxtLink to="/disclaimer" class="underline underline-offset-2 hover:text-cream">{{ $t('landing.disclaimerLink') }}</NuxtLink>
            </p>
          </div>
        </div>
      </section>

      <section class="px-5 py-16 xl:px-12 xl:py-28">
        <div class="mx-auto max-w-[84rem]">
          <h2 class="max-w-[16ch] text-4xl font-extrabold leading-[1.05] text-ink xl:text-6xl">{{ $t('landing.read.title') }}</h2>
          <p class="mt-4 max-w-[40rem] text-base text-soft xl:text-lg">{{ $t('landing.subtitle') }}</p>
          <div class="mt-10 grid gap-10 lg:grid-cols-2 lg:gap-14">
            <div>
              <div class="h-48 overflow-hidden rounded-3xl bg-raised xl:h-64">
                <MountainChart class="h-[150%]" :prices="SAMPLE.prices.slice(-126)" :ground="0.76" :top="0.1" />
              </div>
              <h3 class="mt-5 text-2xl font-extrabold text-ink">{{ $t('landing.read.mountainTitle') }}</h3>
              <p class="mt-2 text-pretty text-base text-soft">{{ $t('landing.read.mountainDesc') }}</p>
            </div>
            <div>
              <div class="flex h-48 flex-col justify-center rounded-3xl bg-earth px-6 text-cream xl:h-64 xl:px-10">
                <p class="mb-5 font-display text-3xl font-extrabold xl:text-4xl">{{ $t('tremor.timesUsual', { times: fmtFixed(EXAMPLE_RATIO, locale, 1) }) }}</p>
                <TremorScale :ratio="EXAMPLE_RATIO" :level="tremorLevel(EXAMPLE_RATIO)" />
              </div>
              <h3 class="mt-5 text-2xl font-extrabold text-ink">{{ $t('landing.read.tremorTitle') }}</h3>
              <p class="mt-2 text-pretty text-base text-soft">{{ $t('landing.read.tremorDesc') }}</p>
            </div>
          </div>
          <div class="mt-9 flex flex-col gap-2.5 sm:flex-row">
            <a href="/terminal/stock/AAPL" class="btn-primary">{{ $t('landing.cta.sample') }}</a>
            <a href="/terminal/pipeline" class="btn-line">{{ $t('landing.cta.pipelines') }}</a>
          </div>
        </div>
      </section>

      <section id="features" class="bg-panel px-5 py-16 xl:px-12 xl:py-24">
        <div class="mx-auto grid max-w-[84rem] gap-x-16 gap-y-8 lg:grid-cols-[22rem_minmax(0,1fr)]">
          <div>
            <h2 class="text-3xl font-extrabold leading-[1.08] text-ink xl:text-[2.75rem]">{{ $t('landing.featuresTitle') }}</h2>
            <p class="mt-3 text-base text-soft">{{ $t('landing.featuresSub') }}</p>
          </div>
          <ul class="grid gap-x-12 sm:grid-cols-2">
            <li v-for="f in features" :key="f.key" class="flex gap-4 border-t border-line py-6">
              <component :is="f.icon" class="mt-0.5 h-6 w-6 flex-none text-accent" :stroke-width="1.8" aria-hidden="true" />
              <div>
                <h3 class="text-lg font-bold text-ink">{{ $t(`landing.features.${f.key}.title`) }}</h3>
                <p class="mt-1 text-pretty text-[0.9375rem] text-soft">{{ $t(`landing.features.${f.key}.desc`) }}</p>
              </div>
            </li>
          </ul>
        </div>
      </section>

      <section id="plans" class="px-5 py-16 xl:px-12 xl:py-24" data-testid="landing-plans">
        <div class="mx-auto max-w-[68rem]">
          <h2 class="max-w-[20ch] text-3xl font-extrabold leading-[1.08] text-ink xl:text-[2.75rem]">{{ $t('landing.pricingTitle') }}</h2>
          <p class="mt-3 max-w-[42rem] text-base text-soft">{{ $t('landing.pricingSub') }}</p>
          <div class="mt-8 grid gap-4 md:grid-cols-2">
            <div
              v-for="plan in (['free', 'pro'] as const)" :key="plan"
              class="flex flex-col overflow-hidden rounded-3xl"
              :class="plan === 'pro' ? 'bg-earth text-cream' : 'border border-line bg-panel text-ink'"
              :data-testid="`landing-plan-${plan}`"
            >
              <MountainChart v-if="plan === 'pro'" class="h-28 bg-raised" :prices="SAMPLE.prices" :ground="0.86" :top="0.12" :right="0" mini />
              <div class="flex flex-1 flex-col p-6" :class="plan === 'pro' ? 'pt-4' : ''">
                <h3 class="text-lg font-bold">{{ $t(`landing.plans.${plan}.name`) }}</h3>
                <p class="mt-1 font-display text-4xl font-extrabold tracking-[-0.02em]">{{ $t(`landing.plans.${plan}.price`) }}</p>
                <p class="mt-1 text-[0.9375rem]" :class="plan === 'pro' ? 'text-dust' : 'text-mute'">{{ $t(`landing.plans.${plan}.note`) }}</p>
                <ul class="mt-5 space-y-2.5 text-[0.9375rem]">
                  <li v-for="n in 3" :key="n" class="flex gap-3">
                    <Check class="mt-0.5 h-[1.125rem] w-[1.125rem] flex-none" :class="plan === 'pro' ? 'text-glow' : 'text-up'" :stroke-width="3" aria-hidden="true" />
                    {{ $t(`landing.plans.${plan}.f${n}`) }}
                  </li>
                </ul>
              </div>
            </div>
          </div>
          <div class="mt-6 flex flex-col gap-2.5 sm:flex-row">
            <NuxtLink :to="plansTo" class="btn-primary" data-testid="landing-get-pro">{{ $t('landing.getPro') }}</NuxtLink>
            <NuxtLink to="/terminal/pricing" class="btn-line" data-testid="landing-see-pricing">{{ $t('landing.seePricing') }}</NuxtLink>
          </div>
        </div>
      </section>

      <section id="faq" class="bg-panel px-5 py-16 xl:px-12 xl:py-24" data-testid="landing-faq">
        <div class="mx-auto grid max-w-[84rem] gap-x-16 gap-y-6 lg:grid-cols-[22rem_minmax(0,1fr)]">
          <h2 class="text-3xl font-extrabold leading-[1.08] text-ink xl:text-[2.75rem]">{{ $t('landing.faqTitle') }}</h2>
          <div class="border-b border-line">
            <details v-for="q in faqKeys" :key="q" class="group border-t border-line">
              <summary class="flex min-h-[3.75rem] cursor-pointer list-none items-center justify-between gap-4 py-3 text-lg font-bold text-ink">
                {{ $t(`landing.faq.${q}.q`) }}
                <Plus class="h-5 w-5 flex-none text-accent transition-transform group-open:rotate-45" aria-hidden="true" />
              </summary>
              <p class="max-w-[46rem] pb-5 text-pretty text-base text-soft">{{ $t(`landing.faq.${q}.a`) }}</p>
            </details>
          </div>
        </div>
      </section>

      <section id="blog" class="px-5 py-16 xl:px-12 xl:py-24">
        <div class="mx-auto max-w-[84rem]">
          <h2 class="text-3xl font-extrabold leading-[1.08] text-ink xl:text-[2.75rem]">{{ $t('landing.blogTitle') }}</h2>
          <p class="mt-3 max-w-[42rem] text-base text-soft">{{ $t('landing.blogSub') }}</p>
          <div class="mt-8 grid gap-x-14 lg:grid-cols-2">
            <article v-for="post in blogPosts" :key="post.slug" class="group relative border-t border-line py-6">
              <p class="text-sm text-mute">{{ formatBlogDate(post.date, locale) }} · {{ $t(`blog.categories.${post.category}`) }}</p>
              <h3 class="mt-1.5 text-xl font-extrabold text-ink">
                <a :href="`/blog/${post.slug}`" class="underline-offset-4 after:absolute after:inset-0 after:content-[''] group-hover:underline">
                  {{ $t(`blog.posts.${post.slug}.title`) }}
                </a>
              </h3>
              <p class="mt-1.5 text-pretty text-[0.9375rem] text-soft">{{ $t(`blog.posts.${post.slug}.excerpt`) }}</p>
            </article>
          </div>
          <a href="/blog" class="btn-line mt-4">{{ $t('landing.viewAll') }}</a>
        </div>
      </section>

      <section data-testid="landing-final-cta">
        <MountainChart class="h-40 xl:h-64" :prices="SAMPLE.prices" :ground="0.98" :top="0.06" :base="0.35" :right="0" mini />
        <div class="bg-earth px-5 pb-12 pt-8 text-cream xl:px-12 xl:pb-16">
          <div class="mx-auto max-w-[84rem]">
            <h2 class="max-w-[18ch] text-4xl font-extrabold leading-[1.05] xl:text-6xl">{{ $t('landing.finalTitle') }}</h2>
            <p class="mt-3 max-w-[40rem] text-lg text-dust">{{ $t('landing.finalSub') }}</p>
            <NuxtLink :to="primaryTo" class="btn-earth mt-6">{{ primaryLabel }}</NuxtLink>
            <p class="mt-5 text-sm text-dust">{{ $t('landing.heroDisclaimer') }}</p>
          </div>
        </div>
      </section>
    </main>

    <AppFooter />
  </div>
</template>

<style scoped>
@keyframes settle {
  from { opacity: 0; transform: translateY(0.35em); }
  to { opacity: 1; transform: none; }
}
.word {
  animation: settle 0.45s ease-out both;
}
</style>
