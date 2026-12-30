<template>
  <TextPage :title="$t('connect.title')" :lead="$t('connect.lead')" scene="contact">
    <h2 class="text-2xl font-extrabold tracking-[-0.02em] text-ink">{{ $t('connect.stepsTitle') }}</h2>
    <ol class="mt-3 list-decimal space-y-3 pl-5 text-[1.0625rem] text-soft">
      <li>{{ $t('connect.s1') }}</li>
      <li>{{ $t('connect.s2') }}</li>
      <li>
        {{ $t('connect.s3') }}
        <span class="mt-2 flex flex-wrap items-center gap-2">
          <code data-testid="mcp-url" class="select-all break-all font-bold text-ink">{{ MCP_URL }}</code>
          <button type="button" class="inline-flex min-h-[2.75rem] items-center rounded-xl border border-line px-4 font-bold text-accent" @click="copy">
            {{ copied ? $t('connect.copied') : $t('connect.copy') }}
          </button>
        </span>
      </li>
      <li>{{ $t('connect.s4') }}</li>
      <li>{{ $t('connect.s5') }}</li>
    </ol>
    <p class="mt-4 text-soft">{{ $t('connect.mobile') }}</p>

    <h2 class="mt-8 text-2xl font-extrabold tracking-[-0.02em] text-ink">{{ $t('connect.dataTitle') }}</h2>
    <p class="mt-2 text-[1.0625rem] text-soft">{{ $t('connect.data') }}</p>

    <h2 class="mt-8 text-2xl font-extrabold tracking-[-0.02em] text-ink">{{ $t('connect.askTitle') }}</h2>
    <ul class="mt-2 list-disc space-y-2 pl-5 text-[1.0625rem] text-soft">
      <li>{{ $t('connect.q1') }}</li>
      <li>{{ $t('connect.q2') }}</li>
    </ul>
    <p class="mt-8 text-sm text-soft">{{ $t('connect.notice') }}</p>
  </TextPage>
</template>

<script setup lang="ts">
definePageMeta({ layout: 'landing' })

const MCP_URL = 'https://kalmate.pages.dev/mcp'
const copied = ref(false)

/** When the clipboard is blocked the address stays selectable, so a failure needs no message. */
async function copy() {
  try {
    await navigator.clipboard.writeText(MCP_URL)
    copied.value = true
  } catch {
    copied.value = false
  }
}

usePageSeo('connect')
</script>
