<template>
  <div class="min-h-screen bg-[#0a0a0a] text-[#e0e0e0] font-sans">
    <a href="#main" class="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-[9999] focus:px-4 focus:py-2 focus:bg-[#00c853] focus:text-black focus:rounded-lg focus:outline-none focus:font-bold focus:text-sm">
      {{ $t('layout.skip') }}
    </a>
    <div id="main" tabindex="-1" class="focus:outline-none">
      <slot />
    </div>
  </div>
</template>

<style>
body {
  background-color: #0a0a0a;
  color: #e0e0e0;
  margin: 0;
  padding: 0;
}

::-webkit-scrollbar { width: 8px; height: 8px; }
::-webkit-scrollbar-track { background: #111; }
::-webkit-scrollbar-thumb { background: #2a2a2a; border-radius: 4px; }
</style>
