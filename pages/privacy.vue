<template>
  <TextPage :title="$t('legal.privacy.title')" :lead="$t('legal.privacy.lead')" scene="privacy">
    <div class="doc">
      <p class="text-base text-mute">{{ $t('legal.privacy.updated') }}</p>

      <section v-for="s in sections" :key="s.key">
        <h2>{{ $t(`legal.privacy.${s.key}.h`) }}</h2>
        <p v-for="p in s.before" :key="p"><PrivacyText :path="`legal.privacy.${s.key}.${p}`" /></p>
        <ul v-if="s.items">
          <li v-for="item in s.items" :key="item.key">
            <strong>{{ item.brand ?? $t(`legal.privacy.${s.key}.${item.key}.b`) }}:</strong>
            {{ $t(`legal.privacy.${s.key}.${item.key}.t`) }}
          </li>
        </ul>
        <p v-for="p in s.after" :key="p"><PrivacyText :path="`legal.privacy.${s.key}.${p}`" /></p>
      </section>
    </div>
  </TextPage>
</template>

<script setup lang="ts">
import { PRIVACY_SECTIONS as sections } from '~/utils/privacy'
definePageMeta({ layout: 'landing' })
usePageSeo('privacy')
</script>
