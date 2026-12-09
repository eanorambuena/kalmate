<template>
  <div class="min-h-screen bg-[#0a0a0a]">
    <Header />

    <main class="max-w-3xl mx-auto px-6 pt-24 pb-24">
      <h1 class="text-4xl md:text-5xl font-bold text-white mb-6">{{ $t('legal.terms.title') }}</h1>
      <p class="text-[#888] text-sm mb-8">{{ $t('legal.updated') }}</p>

      <section class="mb-8">
        <h2 class="text-2xl font-bold text-white mb-4">{{ $t('legal.terms.s1.h') }}</h2>
        <p class="text-[#ccc] leading-relaxed">{{ $t('legal.terms.s1.p1') }}</p>
      </section>

      <section class="mb-8">
        <h2 class="text-2xl font-bold text-white mb-4">{{ $t('legal.terms.s2.h') }}</h2>
        <p class="text-[#ccc] leading-relaxed">{{ $t('legal.terms.s2.p1') }}</p>
      </section>

      <section class="mb-8">
        <h2 class="text-2xl font-bold text-white mb-4">{{ $t('legal.terms.s3.h') }}</h2>
        <p class="text-[#ccc] leading-relaxed">{{ $t('legal.terms.s3.p1') }}</p>
      </section>

      <section class="mb-8">
        <h2 class="text-2xl font-bold text-white mb-4">{{ $t('legal.terms.s4.h') }}</h2>
        <p class="text-[#ccc] leading-relaxed">{{ $t('legal.terms.s4.p1') }}</p>
      </section>

      <section class="mb-8">
        <h2 class="text-2xl font-bold text-white mb-4">{{ $t('legal.terms.s5.h') }}</h2>
        <p class="text-[#ccc] leading-relaxed">{{ $t('legal.terms.s5.p1') }}</p>
      </section>

      <section class="mb-8">
        <h2 class="text-2xl font-bold text-white mb-4">{{ $t('legal.terms.s6.h') }}</h2>
        <p class="text-[#ccc] leading-relaxed">{{ $t('legal.terms.s6.p1') }}</p>
      </section>

      <section class="mb-8">
        <h2 class="text-2xl font-bold text-white mb-4">{{ $t('legal.terms.s7.h') }}</h2>
        <p class="text-[#ccc] leading-relaxed">{{ $t('legal.terms.s7.p1') }}</p>
      </section>

      <section class="mb-8">
        <h2 class="text-2xl font-bold text-white mb-4">{{ $t('legal.terms.s8.h') }}</h2>
        <p class="text-[#ccc] leading-relaxed">
          <i18n-t keypath="legal.terms.s8.p1" scope="global"><template #email><a :href="`mailto:${email}`" class="text-[#00c853] hover:underline">{{ email }}</a></template></i18n-t>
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
usePageSeo('terms')
</script>
