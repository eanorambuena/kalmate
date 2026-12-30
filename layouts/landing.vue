<template>
  <div class="min-h-screen bg-sky text-soft font-sans">
    <a href="#main" class="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-[9999] focus:px-4 focus:py-2 focus:bg-primary focus:text-onprimary focus:rounded-lg focus:outline-none focus:font-bold focus:text-sm">
      {{ $t('layout.skip') }}
    </a>
    <div id="main" tabindex="-1" class="focus:outline-none">
      <slot />
    </div>
  </div>
</template>
