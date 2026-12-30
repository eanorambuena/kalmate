<script setup lang="ts">
import { canonicalUrl } from '../../utils/seo'
import { SAMPLE } from '../../utils/landingSample'
import { tremorOf } from '../../utils/tremor'

definePageMeta({ bleed: true })
usePageSeo('portfolio', { canonical: canonicalUrl('/terminal/portfolio') })

const { user, ready } = useAccount()
const { formatPrice, formatSignedPrice } = useCurrency()

/** The example shown before signing in: 10 shares of Apple bought at 150. */
const SHARES = 10
const PAID = 150
const now = SAMPLE.prices[SAMPLE.prices.length - 1]!
const before = SAMPLE.prices[SAMPLE.prices.length - 2]!
const tremor = tremorOf(SAMPLE.prices)!
</script>

<template>
  <PortfolioTable v-if="user" />
  <SignedOutHero v-else-if="ready" :title="$t('portfolio.heroTitle')" :intro="$t('portfolio.heroIntro')" :prompt="$t('account.promptTitle')">
    <template #example>
      <span class="ml-2 text-[0.9375rem] text-ink">{{ $t('portfolio.exampleHolding', { price: formatPrice(PAID, 'USD', 0) }) }}</span>
      <p class="mt-1 flex flex-wrap items-baseline gap-x-3">
        <strong class="text-[2.375rem] font-extrabold leading-none tracking-[-0.03em] tabular-nums text-ink xl:text-7xl">{{ formatPrice(now * SHARES, 'USD') }}</strong>
        <ChangeText class="text-lg xl:text-2xl" :value="(now / PAID - 1) * 100" />
      </p>
      <p class="mt-1 text-base text-soft">{{ $t('portfolio.gain', { value: formatPrice((now - PAID) * SHARES, 'USD') }) }}</p>
    </template>
    <template #below>
      <p class="text-base text-cream">{{ $t('portfolio.today', { value: formatSignedPrice((now - before) * SHARES, 'USD'), tremor: $t(`tremor.phrase.${tremor.level}`) }) }}</p>
    </template>
  </SignedOutHero>
</template>
