<template>
  <div class="min-h-screen bg-[#0a0a0a]">
    <Header />

    <main class="max-w-3xl mx-auto px-6 pt-24 pb-24">
      <h1 class="text-4xl md:text-5xl font-bold text-white mb-6">{{ $t('contact.title') }}</h1>
      <p class="text-[#ccc] text-lg leading-relaxed mb-12">
        {{ $t('contact.intro') }}
      </p>

      <div class="bg-[#111] border border-[#222] rounded-2xl p-8 mb-8">
        <h2 class="text-xl font-bold text-white mb-4">{{ $t('contact.email') }}</h2>
        <p class="text-[#ccc] mb-2">{{ $t('contact.emailText') }}</p>
        <a :href="`mailto:${email}`" class="text-[#00c853] hover:underline text-lg font-medium break-all">{{ email }}</a>
      </div>

      <div class="bg-[#111] border border-[#222] rounded-2xl p-8 mb-8">
        <h2 class="text-xl font-bold text-white mb-4">GitHub</h2>
        <p class="text-[#ccc] mb-2">{{ $t('contact.githubText') }}</p>
        <a href="https://github.com/eanorambuena/kalmate" target="_blank" rel="noopener noreferrer" class="text-[#00c853] hover:underline text-lg font-medium">{{ githubLabel }}</a>
      </div>

      <div class="bg-[#111] border border-[#222] rounded-2xl p-8">
        <h2 class="text-xl font-bold text-white mb-4">{{ $t('contact.creatorTitle') }}</h2>
        <p class="text-[#ccc] mb-2">{{ $t('contact.creatorText') }}</p>
        <a href="https://eanorambuena.github.io" target="_blank" rel="noopener noreferrer" class="text-[#00c853] hover:underline text-lg font-medium">{{ siteLabel }}</a>
      </div>
    </main>

    <AppFooter />
  </div>
</template>

<script setup lang="ts">
import { CONTACT_EMAIL } from '~/utils/constants'
definePageMeta({ layout: 'landing' })

const email = CONTACT_EMAIL
const githubLabel = 'github.com/eanorambuena/kalmate'
const siteLabel = 'eanorambuena.github.io'

usePageSeo('contact')
</script>
