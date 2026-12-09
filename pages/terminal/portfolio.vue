<script setup lang="ts">
import { canonicalUrl } from '../../utils/seo'

const canonical = canonicalUrl('/terminal/portfolio')

usePageSeo('portfolio', { canonical })

const { user, ready } = useAccount()
</script>

<template>
  <div class="text-xs text-[#ccc] mb-3 tracking-wider font-sans">{{ $t('nav.portfolio') }}</div>
  <HelpHint topic="portfolio" />
  <PortfolioTable v-if="user" />
  <SignInPrompt v-else-if="ready" :title="$t('account.promptTitle')" />
</template>
