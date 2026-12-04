<template>
  <div class="min-h-screen bg-[#0a0a0a]">
    <Header />

    <main class="max-w-3xl mx-auto px-6 pt-24 pb-24">
      <h1 class="text-4xl md:text-5xl font-bold text-white mb-6">{{ $t('about.title') }}</h1>
      <p class="text-[#ccc] text-lg leading-relaxed mb-8">
        {{ $t('about.intro') }}
      </p>

      <section class="mb-12">
        <h2 class="text-2xl font-bold text-white mb-4">{{ $t('about.whyTitle') }}</h2>
        <p class="text-[#ccc] leading-relaxed mb-4">
          {{ $t('about.why1') }}
        </p>
        <p class="text-[#ccc] leading-relaxed">
          {{ $t('about.why2') }}
        </p>
      </section>

      <section class="mb-12">
        <h2 class="text-2xl font-bold text-white mb-4">{{ $t('about.featuresTitle') }}</h2>
        <ul class="space-y-3 text-[#ccc]">
          <li class="flex items-start gap-3">
            <span class="text-[#00c853] mt-1">&#10003;</span>
            <span><strong class="text-white">{{ $t('about.f.data') }}</strong> — {{ $t('about.f.dataDesc') }}</span>
          </li>
          <li class="flex items-start gap-3">
            <span class="text-[#00c853] mt-1">&#10003;</span>
            <span><strong class="text-white">{{ $t('about.f.charts') }}</strong> — {{ $t('about.f.chartsDesc') }}</span>
          </li>
          <li class="flex items-start gap-3">
            <span class="text-[#00c853] mt-1">&#10003;</span>
            <span><strong class="text-white">{{ $t('about.f.portfolio') }}</strong> — {{ $t('about.f.portfolioDesc') }}</span>
          </li>
          <li class="flex items-start gap-3">
            <span class="text-[#00c853] mt-1">&#10003;</span>
            <span><strong class="text-white">{{ $t('about.f.screener') }}</strong> — {{ $t('about.f.screenerDesc') }}</span>
          </li>
          <li class="flex items-start gap-3">
            <span class="text-[#00c853] mt-1">&#10003;</span>
            <span><strong class="text-white">{{ $t('about.f.pipeline') }}</strong> — {{ $t('about.f.pipelineDesc') }}</span>
          </li>
        </ul>
      </section>

      <section class="mb-12">
        <h2 class="text-2xl font-bold text-white mb-4">{{ $t('about.osTitle') }}</h2>
        <p class="text-[#ccc] leading-relaxed">
          {{ $t('about.os') }}
        </p>
      </section>

      <section>
        <h2 class="text-2xl font-bold text-white mb-4">{{ $t('about.creatorTitle') }}</h2>
        <p class="text-[#ccc] leading-relaxed">
          <i18n-t keypath="about.builtBy" tag="span"><template #name><a href="https://eanorambuena.github.io" target="_blank" rel="noopener noreferrer" class="text-[#00c853] hover:underline">Emmanuel Norambuena</a></template></i18n-t>
        </p>
      </section>
    </main>

    <AppFooter />
  </div>
</template>

<script setup lang="ts">
definePageMeta({ layout: 'landing' })

useHead({
  title: 'About Kalmate — Open-Source Financial Terminal & Data Pipeline',
  meta: [
    { name: 'description', content: 'Learn about Kalmate, the free open-source financial terminal with real-time market data, visual data pipeline editor, portfolio tracking, and professional charts. Built by Emmanuel Norambuena.' },
    { name: 'keywords', content: 'kalmate, about kalmate, open source financial terminal, free market data, financial data pipeline, emmanuel norambuena' },
  ],
})
</script>
