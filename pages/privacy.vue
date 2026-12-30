<template>
  <TextPage :title="$t('legal.privacy.title')" scene="privacy">
    <div class="doc">
      <p class="text-base text-mute">{{ $t('legal.updated') }}</p>

      <section>
        <h2>{{ $t('legal.privacy.s1.h') }}</h2>
        <p>{{ $t('legal.privacy.s1.p1') }}</p>
        <p>{{ $t('legal.privacy.s1.p2') }}</p>
      </section>

      <section>
        <h2>{{ $t('legal.privacy.s2.h') }}</h2>
        <p>{{ $t('legal.privacy.s2.intro') }}</p>
        <ul>
          <li><strong>{{ $t('legal.privacy.s2.adsLabel') }}</strong> {{ $t('legal.privacy.s2.ads') }}</li>
          <li><strong>{{ $t('legal.privacy.s2.analyticsLabel') }}</strong> {{ $t('legal.privacy.s2.analytics') }}</li>
          <li><strong>{{ $t('legal.privacy.s2.funcLabel') }}</strong> {{ $t('legal.privacy.s2.func') }}</li>
        </ul>
      </section>

      <section>
        <h2>{{ $t('legal.privacy.s3.h') }}</h2>
        <p>{{ $t('legal.privacy.s3.p1') }}</p>
        <p>
          <i18n-t keypath="legal.privacy.s3.p2" scope="global"><template #link><a href="https://adssettings.google.com" target="_blank" rel="noopener noreferrer">{{ $t('legal.privacy.s3.link') }}</a></template></i18n-t>
        </p>
        <p>{{ $t('legal.privacy.s3.p3') }}</p>
      </section>

      <section>
        <h2>{{ $t('legal.privacy.s4.h') }}</h2>
        <p>{{ $t('legal.privacy.s4.intro') }}</p>
        <ul>
          <li v-for="s in services" :key="s.name"><strong>{{ s.name }}</strong> — {{ $t('legal.privacy.s4.' + s.key) }}</li>
        </ul>
      </section>

      <section>
        <h2>{{ $t('legal.privacy.s5.h') }}</h2>
        <p>{{ $t('legal.privacy.s5.p1') }}</p>
      </section>

      <section>
        <h2>{{ $t('legal.privacy.s6.h') }}</h2>
        <p>{{ $t('legal.privacy.s6.p1') }}</p>
      </section>

      <section>
        <h2>{{ $t('legal.privacy.s7.h') }}</h2>
        <p>
          <i18n-t keypath="legal.privacy.s7.p1" scope="global"><template #email><a :href="`mailto:${email}`">{{ email }}</a></template></i18n-t>
        </p>
      </section>
    </div>
  </TextPage>
</template>

<script setup lang="ts">
import { CONTACT_EMAIL } from '~/utils/constants'
definePageMeta({ layout: 'landing' })

const email = CONTACT_EMAIL
const services = [
  { name: 'Yahoo Finance', key: 'yahoo' },
  { name: 'TradingView', key: 'tradingview' },
  { name: 'Google AdSense', key: 'adsense' },
  { name: 'Cloudflare Pages', key: 'cloudflare' },
]
usePageSeo('privacy')
</script>
