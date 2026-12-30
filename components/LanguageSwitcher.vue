<template>
  <label class="inline-flex items-center gap-1 text-xs text-soft">
    <span class="sr-only">{{ $t('common.language') }}</span>
    <select
      :data-testid="testid"
      class="h-11 cursor-pointer rounded-xl border border-line bg-transparent px-2 text-[0.9375rem] font-semibold text-ink hover:bg-ink/5 focus:border-accent focus:outline-none"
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
