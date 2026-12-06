<template>
  <label class="inline-flex items-center gap-1 text-xs text-[#ccc]">
    <span class="sr-only">{{ $t('common.language') }}</span>
    <select
      :data-testid="testid"
      class="bg-[#1a1a1a] border border-[#333] rounded px-1.5 py-1 text-xs text-[#ccc] hover:text-white focus:outline-none focus:border-[#00c853]"
      @change="setLocale(($event.target as HTMLSelectElement).value as typeof locale)"
    >
      <option v-for="l in locales" :key="l.code" :value="l.code" :selected="l.code === locale">{{ l.code.toUpperCase() }} · {{ l.name }}</option>
    </select>
  </label>
</template>

<script setup lang="ts">
withDefaults(defineProps<{ testid?: string }>(), { testid: 'language-switcher' })
const { locale, locales, setLocale } = useI18n()
</script>
