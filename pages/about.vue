<template>
  <div class="min-h-screen bg-sky">
    <Header />

    <main class="max-w-3xl mx-auto px-6 pt-24 pb-24">
      <h1 class="text-4xl md:text-5xl font-bold text-ink mb-6">{{ $t('about.title') }}</h1>
      <p class="text-soft text-lg leading-relaxed mb-8">
        {{ $t('about.intro') }}
      </p>

      <section class="mb-12">
        <h2 class="text-2xl font-bold text-ink mb-4">{{ $t('about.whyTitle') }}</h2>
        <p class="text-soft leading-relaxed mb-4">
          {{ $t('about.why1') }}
        </p>
        <p class="text-soft leading-relaxed">
          {{ $t('about.why2') }}
        </p>
      </section>

      <section class="mb-12">
        <h2 class="text-2xl font-bold text-ink mb-4">{{ $t('about.featuresTitle') }}</h2>
        <ul class="space-y-3 text-soft">
          <li class="flex items-start gap-3">
            <span class="text-accent mt-1">&#10003;</span>
            <span><strong class="text-ink">{{ $t('about.f.data') }}</strong> — {{ $t('about.f.dataDesc') }}</span>
          </li>
          <li class="flex items-start gap-3">
            <span class="text-accent mt-1">&#10003;</span>
            <span><strong class="text-ink">{{ $t('about.f.charts') }}</strong> — {{ $t('about.f.chartsDesc') }}</span>
          </li>
          <li class="flex items-start gap-3">
            <span class="text-accent mt-1">&#10003;</span>
            <span><strong class="text-ink">{{ $t('about.f.portfolio') }}</strong> — {{ $t('about.f.portfolioDesc') }}</span>
          </li>
          <li class="flex items-start gap-3">
            <span class="text-accent mt-1">&#10003;</span>
            <span><strong class="text-ink">{{ $t('about.f.screener') }}</strong> — {{ $t('about.f.screenerDesc') }}</span>
          </li>
          <li class="flex items-start gap-3">
            <span class="text-accent mt-1">&#10003;</span>
            <span><strong class="text-ink">{{ $t('about.f.pipeline') }}</strong> — {{ $t('about.f.pipelineDesc') }}</span>
          </li>
        </ul>
      </section>

      <section class="mb-12">
        <h2 class="text-2xl font-bold text-ink mb-4">{{ $t('about.osTitle') }}</h2>
        <p class="text-soft leading-relaxed">
          {{ $t('about.os') }}
        </p>
      </section>

      <section>
        <h2 class="text-2xl font-bold text-ink mb-4">{{ $t('about.creatorTitle') }}</h2>
        <p class="text-soft leading-relaxed">
          <i18n-t keypath="about.builtBy" tag="span"><template #name><a href="https://eanorambuena.github.io" target="_blank" rel="noopener noreferrer" class="text-accent hover:underline">{{ author }}</a></template></i18n-t>
        </p>
      </section>
    </main>

    <AppFooter />
  </div>
</template>

<script setup lang="ts">
definePageMeta({ layout: 'landing' })

const author = 'Emmanuel Norambuena'

usePageSeo('about')
</script>
