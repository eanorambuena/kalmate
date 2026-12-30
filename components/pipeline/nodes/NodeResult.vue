<template>
  <div v-if="error || headline || alert || extras.length" class="min-w-0">
    <p v-if="error" class="line-clamp-3 break-words text-sm leading-snug text-down">{{ error }}</p>
    <p v-else-if="headline" class="break-words text-[1.625rem] font-extrabold leading-tight tracking-[-0.02em] tabular-nums" :class="headline.cls">{{ headline.text }}</p>
    <span
      v-if="alert"
      class="mt-1 inline-block rounded-lg px-2 py-0.5 text-[0.8125rem] font-bold"
      :class="alert.triggered ? 'bg-down text-sky' : 'bg-raised text-ink'"
    >{{ alert.triggered ? $t('node.triggered') : $t('node.watching') }}</span>
    <p v-for="(line, i) in extras" :key="i" class="mt-1 text-[0.8125rem] leading-snug" data-testid="node-extra" :class="line.cls" :title="line.text">{{ line.text }}</p>
  </div>
</template>

<script setup lang="ts">
/** The outcome of a node's last run, shared by the canvas card and the phone list. */
const props = defineProps<{ data: Record<string, any> }>()
const { error, headline, alert, extras } = useNodeResult(() => props.data)
</script>
