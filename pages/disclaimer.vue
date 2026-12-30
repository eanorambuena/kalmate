<template>
  <div class="min-h-screen bg-sky">
    <Header />

    <main class="max-w-3xl mx-auto px-6 pt-24 pb-24">
      <h1 class="text-4xl md:text-5xl font-bold text-ink mb-6">{{ $t('legal.disclaimer.title') }}</h1>
      <p class="text-mute text-sm mb-8">{{ $t('legal.updated') }}</p>

      <section class="mb-8">
        <h2 class="text-2xl font-bold text-ink mb-4">{{ $t('legal.disclaimer.s1.h') }}</h2>
        <p class="text-soft leading-relaxed mb-4">{{ $t('legal.disclaimer.s1.p1') }}</p>
        <p class="text-soft leading-relaxed">{{ $t('legal.disclaimer.s1.p2') }}</p>
      </section>

      <section class="mb-8">
        <h2 class="text-2xl font-bold text-ink mb-4">{{ $t('legal.disclaimer.s2.h') }}</h2>
        <p class="text-soft leading-relaxed">{{ $t('legal.disclaimer.s2.p1') }}</p>
      </section>

      <section class="mb-8">
        <h2 class="text-2xl font-bold text-ink mb-4">{{ $t('legal.disclaimer.s3.h') }}</h2>
        <p class="text-soft leading-relaxed">{{ $t('legal.disclaimer.s3.p1') }}</p>
      </section>

      <section class="mb-8">
        <h2 class="text-2xl font-bold text-ink mb-4">{{ $t('legal.disclaimer.s4.h') }}</h2>
        <p class="text-soft leading-relaxed">{{ $t('legal.disclaimer.s4.p1') }}</p>
      </section>

      <section class="mb-8">
        <h2 class="text-2xl font-bold text-ink mb-4">{{ $t('legal.disclaimer.s5.h') }}</h2>
        <p class="text-soft leading-relaxed">{{ $t('legal.disclaimer.s5.p1') }}</p>
      </section>

      <section class="mb-8">
        <h2 class="text-2xl font-bold text-ink mb-4">{{ $t('legal.disclaimer.s6.h') }}</h2>
        <p class="text-soft leading-relaxed">{{ $t('legal.disclaimer.s6.p1') }}</p>
      </section>

      <section>
        <h2 class="text-2xl font-bold text-ink mb-4">{{ $t('legal.disclaimer.s7.h') }}</h2>
        <p class="text-soft leading-relaxed">
          <i18n-t keypath="legal.disclaimer.s7.p1" scope="global"><template #email><a :href="`mailto:${email}`" class="text-accent hover:underline">{{ email }}</a></template></i18n-t>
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
usePageSeo('disclaimer')
</script>
