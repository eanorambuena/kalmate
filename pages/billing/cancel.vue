<script setup lang="ts">
// Where the payment provider sends the buyer when they back out of checkout. Nothing is changed here.
const { t } = useI18n()

definePageMeta({ bleed: true })
useHead({
  title: () => `${t('billing.cancelTitle')} | Kalmate`,
  meta: [{ name: 'robots', content: 'noindex' }],
})
</script>

<template>
  <NoticePage scene="billing" data-testid="billing-cancel">
    <h1 class="max-w-[20ch] text-balance text-[2.125rem] font-extrabold leading-[1.08] tracking-[-0.025em] text-ink sm:text-5xl xl:text-6xl">{{ $t('billing.cancelTitle') }}</h1>
    <p class="mt-3 max-w-[48ch] text-lg text-soft xl:text-xl">{{ $t('billing.cancelBody') }}</p>
    <NuxtLink to="/terminal/pricing" class="btn-primary mt-5">{{ $t('billing.backPricing') }}</NuxtLink>
  </NoticePage>
</template>
