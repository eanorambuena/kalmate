<script setup lang="ts">
// Where the payment provider sends the buyer when they back out of checkout. Nothing is changed here.
const { t } = useI18n()

useHead({
  title: () => `${t('billing.cancelTitle')} | Kalmate`,
  meta: [{ name: 'robots', content: 'noindex' }],
})
</script>

<template>
  <div class="mx-auto max-w-md px-4 py-16 text-center" data-testid="billing-cancel">
    <h1 class="mb-3 text-lg font-bold text-white">{{ $t('billing.cancelTitle') }}</h1>
    <p class="mb-6 text-sm text-[#ccc]">{{ $t('billing.cancelBody') }}</p>
    <NuxtLink to="/terminal/pricing" class="text-sm text-[#2979ff] hover:underline">{{ $t('billing.backPricing') }}</NuxtLink>
  </div>
</template>
