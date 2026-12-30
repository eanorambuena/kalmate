<template>
  <footer class="bg-earth px-5 pt-12 text-cream xl:px-12 xl:pb-10" :class="route.path.startsWith('/terminal') ? 'pb-28' : 'pb-10'">
    <div class="mx-auto max-w-[84rem]">
      <div class="grid grid-cols-2 gap-x-6 gap-y-10 md:grid-cols-[1.6fr_1fr_1fr]">
        <div class="col-span-2 md:col-span-1">
          <div class="font-display text-2xl font-black leading-none tracking-[-0.03em]">{{ brand }}</div>
          <p class="mt-3 max-w-sm text-base text-dust">{{ $t('footer.tagline') }}</p>
          <p class="mt-3 max-w-sm text-sm text-dust">{{ $t('footer.notAdvice') }}</p>
          <a :href="`mailto:${email}`" class="mt-2 inline-flex min-h-[2.75rem] items-center break-all text-sm text-dust underline-offset-4 hover:text-cream hover:underline">
            {{ email }}
          </a>
        </div>

        <div v-for="group in groups" :key="group.title">
          <h2 class="text-base font-bold">{{ $t(group.title) }}</h2>
          <ul class="mt-2">
            <li v-for="link in group.links" :key="link.to">
              <NuxtLink :to="link.to" class="inline-flex min-h-[2.5rem] items-center text-[0.9375rem] text-dust underline-offset-4 hover:text-cream hover:underline">{{ $t(link.label) }}</NuxtLink>
            </li>
          </ul>
        </div>
      </div>

      <AdBanner />

      <div class="mt-10 border-t border-earth-seam pt-6">
        <div class="flex flex-wrap gap-2.5">
          <a v-if="m.githubSponsors.enabled" :href="m.githubSponsors.url" target="_blank" rel="noopener noreferrer" :class="supportClass">
            <Heart class="h-4 w-4 flex-none" aria-hidden="true" />
            {{ $t('common.sponsor') }}
          </a>
          <a v-if="m.buda.enabled" :href="m.buda.url" target="_blank" rel="noopener noreferrer" :class="supportClass">
            {{ $t('footer.budaLabel') }}
          </a>
          <button v-if="m.fintual.enabled" type="button" :class="supportClass" @click="showFintualModal = true">
            {{ $t('footer.fintualLabel') }}
          </button>
        </div>

        <div class="mt-6 flex flex-wrap gap-x-6 gap-y-1.5 text-sm text-dust">
          <span>&copy; {{ year }} {{ brandName }}. {{ $t('footer.license') }}</span>
          <span>{{ $t('footer.data') }}</span>
          <span>{{ $t('footer.deploy') }}</span>
        </div>
      </div>
    </div>
  </footer>

  <Modal v-model="showFintualModal">
    <div class="bg-panel border border-line rounded-2xl p-8 max-w-md w-full shadow-2xl">
      <button type="button" class="absolute right-2 top-2 flex h-11 w-11 cursor-pointer items-center justify-center rounded-xl text-lg text-ink hover:bg-ink/5" :aria-label="$t('common.close')" @click="showFintualModal = false">✕</button>
      <div class="text-center">
        <div class="w-16 h-16 rounded-2xl flex items-center justify-center text-2xl font-bold mx-auto mb-4 bg-accent/10 text-accent">{{ $t('footer.fintualMark') }}</div>
        <h3 class="text-ink font-bold text-lg mb-3">{{ $t('footer.fintualLabel') }}</h3>
        <p class="text-soft text-sm leading-relaxed mb-4">
          <i18n-t keypath="footer.fintual.builtBy" tag="span"><template #name><strong class="text-ink">{{ author }}</strong></template></i18n-t>
        </p>
        <p class="text-soft text-sm leading-relaxed mb-6">
          {{ $t('footer.fintual.body') }}
        </p>
        <a
          :href="m.fintual.url"
          target="_blank"
          rel="noopener noreferrer"
          class="btn-primary"
          @click="showFintualModal = false"
        >
          {{ $t('footer.fintual.go', { name: 'Fintual' }) }}
        </a>
      </div>
    </div>
  </Modal>
</template>

<script setup lang="ts">
import { CONTACT_EMAIL } from '~/utils/constants'
import { Heart } from '@lucide/vue'
import Modal from './Modal.vue'
import { monetization as m } from '../utils/monetization'

const route = useRoute()
const showFintualModal = ref(false)
const brand = 'kalmate'
const brandName = 'Kalmate'
const email = CONTACT_EMAIL
const author = 'Emmanuel Norambuena'
const year = new Date().getFullYear()
const supportClass = 'inline-flex min-h-[2.75rem] items-center gap-2 rounded-xl border border-[#A3694A] px-4 text-left text-sm font-semibold text-cream transition-colors hover:bg-cream/10'

const groups = [
  {
    title: 'footer.links',
    links: [
      { to: '/terminal', label: 'footer.terminal' },
      { to: '/terminal/pipeline', label: 'footer.pipeline' },
      { to: '/about', label: 'footer.about' },
      { to: '/contact', label: 'footer.contact' },
      { to: '/blog', label: 'footer.blog' },
    ],
  },
  {
    title: 'footer.legal',
    links: [
      { to: '/privacy', label: 'footer.privacy' },
      { to: '/terms', label: 'footer.terms' },
      { to: '/disclaimer', label: 'footer.disclaimer' },
    ],
  },
]
</script>
