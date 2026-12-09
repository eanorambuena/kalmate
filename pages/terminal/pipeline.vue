<script setup lang="ts">
import { canonicalUrl } from '../../utils/seo'
import PipelineEditor from '../../components/pipeline/PipelineEditor.vue'
import PipelineTutorial from '../../components/pipeline/PipelineTutorial.vue'

const canonical = canonicalUrl('/terminal/pipeline')

const nt = useNodeText()

usePageSeo('pipeline', { canonical })

const tutorialKey = ref(0)

function showTutorial() {
  if (import.meta.client) localStorage.removeItem('kalmate-pipeline-tutorial')
  tutorialKey.value++
}
</script>

<style>
/* Full-bleed only while the editor is mounted: this is global CSS and would otherwise strip the layout
   gutter from every other page once the pipeline chunk has loaded. */
main#main-content:has(> .pipeline-page) {
  max-width: none !important;
  padding-left: 0 !important;
  padding-right: 0 !important;
}
</style>

<template>
  <ClientOnly>
    <div class="pipeline-page">
      <PipelineEditor @help="showTutorial" />
      <PipelineTutorial :key="tutorialKey" />
    </div>
    <template #fallback>
      <div class="max-w-3xl mx-auto px-6 py-24 text-center">
        <h1 class="text-3xl font-bold text-white mb-4">{{ $t('pipeline.fallback.title') }}</h1>
        <p class="text-[#ccc] mb-6">{{ $t('pipeline.fallback.body') }}</p>
        <div class="flex flex-wrap justify-center gap-2 text-sm text-[#888]">
          <span class="bg-[#111] px-3 py-1 rounded">{{ nt.label('symbolInput') }}</span>
          <span class="text-[#555]">→</span>
          <span class="bg-[#111] px-3 py-1 rounded">{{ nt.label('kalmanFilter') }}</span>
          <span class="text-[#555]">→</span>
          <span class="bg-[#111] px-3 py-1 rounded">{{ nt.label('chartOutput') }}</span>
        </div>
        <p class="text-[#888] text-xs mt-6">{{ $t('pipeline.fallback.loading') }}</p>
      </div>
    </template>
  </ClientOnly>
</template>
