<template>
  <TextPage :title="$t('legal.disclaimer.title')" scene="disclaimer">
    <div class="doc">
      <p class="text-base text-mute">{{ $t('legal.updated') }}</p>

      <section>
        <h2>{{ $t('legal.disclaimer.s1.h') }}</h2>
        <p>{{ $t('legal.disclaimer.s1.p1') }}</p>
        <p>{{ $t('legal.disclaimer.s1.p2') }}</p>
      </section>

      <section>
        <h2>{{ $t('legal.disclaimer.s2.h') }}</h2>
        <p>{{ $t('legal.disclaimer.s2.p1') }}</p>
      </section>

      <section>
        <h2>{{ $t('legal.disclaimer.s3.h') }}</h2>
        <p>{{ $t('legal.disclaimer.s3.p1') }}</p>
      </section>

      <section>
        <h2>{{ $t('legal.disclaimer.s4.h') }}</h2>
        <p>{{ $t('legal.disclaimer.s4.p1') }}</p>
      </section>

      <section>
        <h2>{{ $t('legal.disclaimer.s5.h') }}</h2>
        <p>{{ $t('legal.disclaimer.s5.p1') }}</p>
      </section>

      <section>
        <h2>{{ $t('legal.disclaimer.s6.h') }}</h2>
        <p>{{ $t('legal.disclaimer.s6.p1') }}</p>
      </section>

      <section>
        <h2>{{ $t('legal.disclaimer.s7.h') }}</h2>
        <p>
          <i18n-t keypath="legal.disclaimer.s7.p1" scope="global"><template #email><a :href="`mailto:${email}`">{{ email }}</a></template></i18n-t>
        </p>
      </section>
    </div>
  </TextPage>
</template>

<script setup lang="ts">
import { CONTACT_EMAIL } from '~/utils/constants'
definePageMeta({ layout: 'landing' })

const email = CONTACT_EMAIL
usePageSeo('disclaimer')
</script>
