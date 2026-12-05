<script setup lang="ts">
import { canonicalUrl } from '../../utils/seo'

const canonical = canonicalUrl('/terminal/portfolio')

usePageSeo('portfolio', { canonical })
</script>

<template>
  <div class="text-xs text-[#ccc] mb-3 tracking-wider font-sans">{{ $t('nav.portfolio') }}</div>
  <PortfolioTable />
</template>
