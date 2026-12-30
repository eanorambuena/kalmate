<template>
  <i18n-t :keypath="path" tag="span" scope="global">
    <template #email><a :href="`mailto:${email}`">{{ email }}</a></template>
    <template #adSettings><a href="https://adssettings.google.com" target="_blank" rel="noopener noreferrer">{{ $t('legal.privacy.ads.settings') }}</a></template>
    <template #adChoices><a href="https://www.aboutads.info" target="_blank" rel="noopener noreferrer">{{ AD_CHOICES }}</a></template>
  </i18n-t>
</template>

<script setup lang="ts">
import { CONTACT_EMAIL as email } from '~/utils/constants'

/** One paragraph of the privacy policy, with its links in place. */
defineProps<{ path: string }>()
const AD_CHOICES = 'aboutads.info'
</script>
