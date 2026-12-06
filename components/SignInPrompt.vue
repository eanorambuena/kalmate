<script setup lang="ts">
defineProps<{ title: string }>()

const route = useRoute()
</script>

<template>
  <section class="mx-auto max-w-md rounded-lg border border-[#2a2a2a] bg-[#111] p-6 text-center" data-testid="sign-in-prompt">
    <h2 class="mb-2 text-sm font-bold text-white">{{ title }}</h2>
    <p class="mb-4 text-xs text-[#ccc]">{{ $t('account.promptBody') }}</p>
    <NuxtLink
      :to="{ path: '/login', query: { next: route.fullPath } }"
      class="inline-block rounded-md bg-[#00c853] px-4 py-2 text-sm font-bold text-black hover:brightness-110 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#00c853]"
    >
      {{ $t('account.promptAction') }}
    </NuxtLink>
  </section>
</template>
