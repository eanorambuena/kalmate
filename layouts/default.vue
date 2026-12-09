<template>
  <div class="min-h-screen" style="background-color: var(--bg-primary); color: var(--text-primary);">
    <a href="#main-content" class="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-[9999] focus:px-4 focus:py-2 focus:bg-[#00c853] focus:text-black focus:rounded-lg focus:outline-none focus:font-bold focus:text-sm">
      {{ $t('layout.skip') }}
    </a>
    <Header />
    <main id="main-content" tabindex="-1" class="focus:outline-none relative max-w-7xl mx-auto px-4 py-4 pb-24 xl:pb-6 min-h-screen" role="main" data-testid="page-main" :aria-label="pageLabel">
      <slot />
    </main>
    <AppFooter />
    <Toast />
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import Toast from '../components/Toast.vue'

const route = useRoute()
const { t } = useI18n()
const pageLabel = computed(() => {
  const path = route.path
  if (path.includes('/portfolio')) return t('layout.label.portfolio')
  if (path.includes('/alerts')) return t('layout.label.alerts')
  if (path.includes('/screener')) return t('layout.label.screener')
  if (path.includes('/pipeline')) return t('layout.label.pipeline')
  if (path.includes('/pricing')) return t('layout.label.pricing')
  return t('layout.label.market')
})
</script>
