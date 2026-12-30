<template>
  <TextPage :title="$t('about.title')" :lead="$t('about.intro')" scene="about">
    <div class="doc">
      <section>
        <h2>{{ $t('about.whyTitle') }}</h2>
        <p>{{ $t('about.why1') }}</p>
        <p>{{ $t('about.why2') }}</p>
      </section>

      <section>
        <h2>{{ $t('about.featuresTitle') }}</h2>
        <dl class="mt-3 grid gap-x-10 sm:grid-cols-2">
          <div v-for="f in FEATURES" :key="f" class="border-t border-line py-3">
            <dt class="font-bold text-ink">{{ $t(`about.f.${f}`) }}</dt>
            <dd>{{ $t(`about.f.${f}Desc`) }}</dd>
          </div>
        </dl>
      </section>

      <section>
        <h2>{{ $t('about.osTitle') }}</h2>
        <p>{{ $t('about.os') }}</p>
      </section>

      <section>
        <h2>{{ $t('about.creatorTitle') }}</h2>
        <p><i18n-t keypath="about.builtBy" tag="span"><template #name><a href="https://eanorambuena.github.io" target="_blank" rel="noopener noreferrer">{{ author }}</a></template></i18n-t></p>
      </section>
    </div>
  </TextPage>
</template>

<script setup lang="ts">
definePageMeta({ layout: 'landing' })

const FEATURES = ['data', 'charts', 'portfolio', 'screener', 'pipeline'] as const
const author = 'Emmanuel Norambuena'

usePageSeo('about')
</script>
