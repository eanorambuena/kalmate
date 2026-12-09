<script setup lang="ts">
/**
 * Collapsible "What is this? / How to read it" hint in plain language.
 * `topic` names a block under the `help` i18n namespace with `summary`,
 * `body` and an optional list of `terms` ({ term, def }).
 */
const props = defineProps<{ topic: string }>()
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
  <details class="text-xs font-sans my-2 max-w-3xl" :data-testid="`help-${topic}`">
    <summary class="cursor-pointer text-[#8ab4ff] hover:text-white select-none rounded focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#2979ff]">
      {{ t(`help.${topic}.summary`) }}
    </summary>
    <div class="mt-2 p-3 bg-[#0d1117] border border-[#2a2f3a] rounded text-[#ccc] leading-relaxed">
      <p>{{ t(`help.${topic}.body`) }}</p>
      <dl v-if="terms.length" class="mt-2 space-y-1">
        <div v-for="x in terms" :key="x.term">
          <dt class="inline font-semibold text-white">{{ x.term }}</dt>
          <dd class="inline"> — {{ x.def }}</dd>
        </div>
      </dl>
      <NuxtLink v-if="post" :to="`/blog/${post}`" class="mt-2 inline-block text-[#8ab4ff] hover:text-white underline" :data-testid="`help-${topic}-post`">{{ t('help.readPost') }}</NuxtLink>
      <p class="mt-2 text-[10px] text-[#999]">{{ t('help.notAdvice') }}</p>
    </div>
  </details>
</template>
