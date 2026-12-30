<template>
  <section class="w-full max-w-[60rem]" :aria-label="$t('editor.emptyTitle')" data-testid="empty-state">
    <p class="text-base leading-normal text-soft md:text-lg">{{ $t('editor.emptyIntro') }}</p>
    <ul class="mt-3 grid gap-2.5 md:mt-6 md:grid-cols-2 md:gap-4">
      <li v-for="tpl in templates" :key="tpl.id">
        <button
          type="button"
          class="flex h-full w-full items-center gap-3 rounded-2xl border border-line bg-panel p-3 text-left transition-colors hover:border-mute md:flex-col md:items-stretch md:p-4"
          :data-testid="`template-${tpl.id}`"
          :data-locked="allowed(tpl.id) ? undefined : 'true'"
          @click="emit('choose', tpl)"
        >
          <svg viewBox="0 0 120 56" class="h-16 w-24 flex-none rounded-lg bg-raised md:h-28 md:w-full" :preserveAspectRatio="'none'" aria-hidden="true">
            <template v-if="tpl.id === 'forecast'">
              <path d="M0 56V36C18 34 24 20 40 22S62 30 74 26V56Z" fill="rgb(var(--c-s2))" />
              <path d="M74 26 120 6V46Z" fill="rgb(var(--c-s2))" opacity=".35" />
            </template>
            <template v-else-if="tpl.id === 'compare-two-assets'">
              <path d="M0 56V42C24 40 30 24 52 26S86 14 120 8V56Z" fill="rgb(var(--c-s3))" />
              <path d="M0 56V46C20 34 38 44 60 38S96 26 120 30V56Z" fill="rgb(var(--c-s2))" />
            </template>
            <template v-else-if="tpl.id === 'valuation'">
              <path d="M0 56V38C18 36 26 18 44 20S76 32 120 14V56Z" fill="rgb(var(--c-s2))" />
              <path d="M0 30H120" stroke="rgb(var(--c-ink))" stroke-width="2" stroke-dasharray="5 4" vector-effect="non-scaling-stroke" />
            </template>
            <template v-else>
              <path d="M0 56V40C20 36 28 18 48 20S84 24 120 10V56Z" fill="rgb(var(--c-s2))" />
              <path d="M0 42 8 34 14 38 24 26 32 30 40 14 48 24 58 18 66 26 76 20 84 27 94 14 102 19 112 7 120 12" fill="none" stroke="rgb(var(--c-ink))" stroke-width="2" vector-effect="non-scaling-stroke" />
            </template>
          </svg>
          <span class="min-w-0">
            <span class="flex items-center gap-2 text-base font-bold text-ink md:text-lg">
              {{ text(tpl, 'name') }}
              <Lock v-if="!allowed(tpl.id)" class="h-4 w-4 text-mute" :aria-label="$t('editor.pro')" />
              <span v-if="tpl.pro" class="rounded-md bg-primary px-1.5 py-0.5 text-[0.75rem] leading-none text-onprimary">{{ $t('pro.badge') }}</span>
            </span>
            <span class="mt-0.5 line-clamp-2 text-sm leading-snug text-soft md:line-clamp-none">{{ text(tpl, 'description') }}</span>
          </span>
        </button>
      </li>
    </ul>
  </section>
</template>

<script setup lang="ts">
import { Lock } from '@lucide/vue'
import { templates, type PipelineTemplate } from '../../utils/pipeline/templates'

/** What an empty pipeline offers: examples that already work. */
defineProps<{ allowed: (id: string) => boolean }>()
const emit = defineEmits<{ choose: [template: PipelineTemplate] }>()

const { t, te } = useI18n()
const text = (tpl: PipelineTemplate, field: 'name' | 'description') => {
  const key = `editor.templates.${tpl.id}.${field}`
  return te(key) ? t(key) : tpl[field]
}
</script>
