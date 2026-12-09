<script setup lang="ts">
import { canonicalUrl } from '../../utils/seo'

const canonical = canonicalUrl('/terminal/portfolio')

usePageSeo('portfolio', { canonical })

const { user, ready } = useAccount()
</script>

<template>
  <h1 class="text-xs text-[#ccc] mb-3 tracking-wider font-sans font-normal">{{ $t('nav.portfolio') }}</h1>
  <HelpHint topic="portfolio" />
  <PortfolioTable v-if="user" />
  <SignInPrompt v-else-if="ready" :title="$t('account.promptTitle')" />
</template>
