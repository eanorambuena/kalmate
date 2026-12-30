<template>
  <TextPage :title="$t('contact.title')" :lead="$t('contact.intro')" scene="contact">
    <dl>
      <div v-for="way in WAYS" :key="way.href" class="border-t border-line py-5 first:border-t-0 first:pt-0">
        <dt class="text-2xl font-extrabold tracking-[-0.02em] text-ink">{{ way.title }}</dt>
        <dd class="mt-1 text-[1.0625rem] text-soft">
          {{ way.text }}
          <a :href="way.href" class="flex min-h-[2.75rem] w-max max-w-full items-center break-all text-lg font-bold text-accent underline underline-offset-4" v-bind="way.href.startsWith('http') ? { target: '_blank', rel: 'noopener noreferrer' } : {}">{{ way.label }}</a>
        </dd>
      </div>
    </dl>
  </TextPage>
</template>

<script setup lang="ts">
import { CONTACT_EMAIL } from '~/utils/constants'
definePageMeta({ layout: 'landing' })

const { t } = useI18n()
const WAYS = computed(() => [
  { title: t('contact.email'), text: t('contact.emailText'), href: `mailto:${CONTACT_EMAIL}`, label: CONTACT_EMAIL },
  { title: 'GitHub', text: t('contact.githubText'), href: 'https://github.com/eanorambuena/kalmate', label: 'github.com/eanorambuena/kalmate' },
  { title: t('contact.creatorTitle'), text: t('contact.creatorText'), href: 'https://eanorambuena.github.io', label: 'eanorambuena.github.io' },
])

usePageSeo('contact')
</script>
