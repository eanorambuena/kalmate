<script setup lang="ts">
import { CircleHelp } from '@lucide/vue'
/**
 * Collapsible "What is this? / How to read it" hint in plain language.
 * `topic` names a block under the `help` i18n namespace with `summary`,
 * `body` and an optional list of `terms` ({ term, def }).
 */
const props = withDefaults(defineProps<{ topic: string; /** On a brown surface. */ earth?: boolean }>(), { earth: false })
const { t, tm, rt } = useI18n()
/** Blog post that explains the topic in more depth, when there is one. */
const POSTS: Record<string, string> = {
  kalman: 'understanding-market-indicators',
  quote: 'what-is-a-financial-terminal',
  portfolio: 'build-diversified-portfolio',
  fundamentals: 'pipeline-nodes-reference',
}
const post = computed(() => POSTS[props.topic])
const terms = computed(() => {
  const raw = tm(`help.${props.topic}.terms`) as unknown
  if (!Array.isArray(raw)) return []
  return raw.map((x: { term: unknown, def: unknown }) => ({
    term: typeof x.term === 'string' ? x.term : rt(x.term as never),
    def: typeof x.def === 'string' ? x.def : rt(x.def as never),
  }))
})
</script>

<template>
  <details class="group max-w-3xl text-[0.9375rem]" :data-testid="`help-${topic}`">
    <summary class="inline-flex min-h-[2.75rem] cursor-pointer select-none list-none items-center gap-2 rounded-lg font-bold underline-offset-4 hover:underline" :class="earth ? 'text-glow' : 'text-accent'">
      <CircleHelp class="h-[1.125rem] w-[1.125rem] flex-none" aria-hidden="true" />
      {{ t(`help.${topic}.summary`) }}
    </summary>
    <div class="mb-3 rounded-2xl bg-sky p-4 leading-relaxed text-soft">
      <p>{{ t(`help.${topic}.body`) }}</p>
      <dl v-if="terms.length" class="mt-3 space-y-1.5">
        <div v-for="x in terms" :key="x.term">
          <dt class="inline font-bold text-ink after:content-[':']">{{ x.term }}</dt>
          <dd class="ml-1 inline">{{ x.def }}</dd>
        </div>
      </dl>
      <NuxtLink v-if="post" :to="`/blog/${post}`" class="mt-1 inline-flex min-h-[2.75rem] items-center font-bold text-accent underline underline-offset-4" :data-testid="`help-${topic}-post`">{{ t('help.readPost') }}</NuxtLink>
      <p class="mt-1 text-sm text-mute">{{ t('help.notAdvice') }}</p>
    </div>
  </details>
</template>
