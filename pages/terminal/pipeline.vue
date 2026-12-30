<script setup lang="ts">
import { canonicalUrl } from '../../utils/seo'
import PipelineEditor from '../../components/pipeline/PipelineEditor.vue'
import PipelineTutorial from '../../components/pipeline/PipelineTutorial.vue'

definePageMeta({ bleed: true })

const canonical = canonicalUrl('/terminal/pipeline')

const nt = useNodeText()

usePageSeo('pipeline', { canonical })

const tutorialKey = ref(0)

function showTutorial() {
  if (import.meta.client) localStorage.removeItem('kalmate-pipeline-tutorial')
  tutorialKey.value++
}
</script>

<template>
  <ClientOnly>
    <div class="pipeline-page">
      <PipelineEditor @help="showTutorial" />
      <PipelineTutorial :key="tutorialKey" />
    </div>
    <template #fallback>
      <div class="mx-auto max-w-3xl px-5 py-16 md:py-24">
        <h1 class="text-[1.75rem] font-extrabold leading-tight tracking-[-0.02em] text-ink md:text-[2.5rem]">{{ $t('pipeline.fallback.title') }}</h1>
        <p class="mt-3 text-lg leading-relaxed text-soft">{{ $t('pipeline.fallback.body') }}</p>
        <ol class="mt-6 flex flex-wrap gap-2 font-semibold text-ink">
          <li v-for="type in ['symbolInput', 'priceFeed', 'kalmanFilter', 'chartOutput']" :key="type" class="card px-4 py-2">{{ nt.label(type) }}</li>
        </ol>
        <p class="mt-6 text-sm text-mute">{{ $t('pipeline.fallback.loading') }}</p>
      </div>
    </template>
  </ClientOnly>
</template>
