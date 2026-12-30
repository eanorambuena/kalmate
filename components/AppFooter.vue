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
    <div class="w-[calc(100vw-2rem)] max-w-md rounded-[1.75rem] bg-panel p-5 sm:p-7" role="dialog" aria-modal="true" :aria-label="$t('footer.fintualLabel')">
      <button type="button" class="icon-btn absolute right-3 top-3" :aria-label="$t('common.close')" @click="showFintualModal = false"><X class="h-5 w-5" aria-hidden="true" /></button>
      <h2 class="pr-10 text-2xl font-extrabold leading-tight tracking-[-0.02em] text-ink">{{ $t('footer.fintualLabel') }}</h2>
      <p class="mt-3 text-base leading-relaxed text-soft">
        <i18n-t keypath="footer.fintual.builtBy" tag="span"><template #name><strong class="text-ink">{{ author }}</strong></template></i18n-t>
      </p>
      <p class="mt-2 text-base leading-relaxed text-soft">{{ $t('footer.fintual.body') }}</p>
      <a :href="m.fintual.url" target="_blank" rel="noopener noreferrer" class="btn-primary mt-5 w-full" @click="showFintualModal = false">{{ $t('footer.fintual.go', { name: 'Fintual' }) }}</a>
    </div>
  </Modal>
</template>

<script setup lang="ts">
import { CONTACT_EMAIL } from '~/utils/constants'
import { Heart, X } from '@lucide/vue'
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
      { to: '/conectar-claude', label: 'footer.connect' },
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
