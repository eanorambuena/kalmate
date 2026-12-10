<template>
  <div class="min-h-screen bg-[#0a0a0a]">
    <Header />

    <main class="max-w-3xl mx-auto px-6 pt-24 pb-24">
      <h1 class="text-4xl md:text-5xl font-bold text-white mb-6">{{ $t('legal.privacy.title') }}</h1>
      <p class="text-[#888] text-sm mb-8">{{ $t('legal.updated') }}</p>

      <section class="mb-8">
        <h2 class="text-2xl font-bold text-white mb-4">{{ $t('legal.privacy.s1.h') }}</h2>
        <p class="text-[#ccc] leading-relaxed mb-4">{{ $t('legal.privacy.s1.p1') }}</p>
        <p class="text-[#ccc] leading-relaxed">{{ $t('legal.privacy.s1.p2') }}</p>
      </section>

      <section class="mb-8">
        <h2 class="text-2xl font-bold text-white mb-4">{{ $t('legal.privacy.s2.h') }}</h2>
        <p class="text-[#ccc] leading-relaxed mb-4">{{ $t('legal.privacy.s2.intro') }}</p>
        <ul class="list-disc pl-6 text-[#ccc] space-y-2">
          <li><strong class="text-white">{{ $t('legal.privacy.s2.adsLabel') }}</strong> {{ $t('legal.privacy.s2.ads') }}</li>
          <li><strong class="text-white">{{ $t('legal.privacy.s2.analyticsLabel') }}</strong> {{ $t('legal.privacy.s2.analytics') }}</li>
          <li><strong class="text-white">{{ $t('legal.privacy.s2.funcLabel') }}</strong> {{ $t('legal.privacy.s2.func') }}</li>
        </ul>
      </section>

      <section class="mb-8">
        <h2 class="text-2xl font-bold text-white mb-4">{{ $t('legal.privacy.s3.h') }}</h2>
        <p class="text-[#ccc] leading-relaxed mb-4">{{ $t('legal.privacy.s3.p1') }}</p>
        <p class="text-[#ccc] leading-relaxed mb-4">
          <i18n-t keypath="legal.privacy.s3.p2" scope="global"><template #link><a href="https://adssettings.google.com" target="_blank" rel="noopener noreferrer" class="text-[#00c853] hover:underline">{{ $t('legal.privacy.s3.link') }}</a></template></i18n-t>
        </p>
        <p class="text-[#ccc] leading-relaxed">{{ $t('legal.privacy.s3.p3') }}</p>
      </section>

      <section class="mb-8">
        <h2 class="text-2xl font-bold text-white mb-4">{{ $t('legal.privacy.s4.h') }}</h2>
        <p class="text-[#ccc] leading-relaxed">{{ $t('legal.privacy.s4.intro') }}</p>
        <ul class="list-disc pl-6 text-[#ccc] space-y-2 mt-4">
          <li v-for="s in services" :key="s.name"><strong class="text-white">{{ s.name }}</strong> — {{ $t('legal.privacy.s4.' + s.key) }}</li>
        </ul>
      </section>

      <section class="mb-8">
        <h2 class="text-2xl font-bold text-white mb-4">{{ $t('legal.privacy.s5.h') }}</h2>
        <p class="text-[#ccc] leading-relaxed">{{ $t('legal.privacy.s5.p1') }}</p>
      </section>

      <section class="mb-8">
        <h2 class="text-2xl font-bold text-white mb-4">{{ $t('legal.privacy.s6.h') }}</h2>
        <p class="text-[#ccc] leading-relaxed">{{ $t('legal.privacy.s6.p1') }}</p>
      </section>

      <section class="mb-8">
        <h2 class="text-2xl font-bold text-white mb-4">{{ $t('legal.privacy.s7.h') }}</h2>
        <p class="text-[#ccc] leading-relaxed">
          <i18n-t keypath="legal.privacy.s7.p1" scope="global"><template #email><a :href="`mailto:${email}`" class="text-[#00c853] hover:underline">{{ email }}</a></template></i18n-t>
        </p>
      </section>
    </main>

    <AppFooter />
  </div>
</template>

<script setup lang="ts">
import { CONTACT_EMAIL } from '~/utils/constants'
definePageMeta({ layout: 'landing' })

const email = CONTACT_EMAIL
const services = [
  { name: 'Yahoo Finance', key: 'yahoo' },
  { name: 'TradingView', key: 'tradingview' },
  { name: 'Google AdSense', key: 'adsense' },
  { name: 'Cloudflare Pages', key: 'cloudflare' },
]
usePageSeo('privacy')
</script>
