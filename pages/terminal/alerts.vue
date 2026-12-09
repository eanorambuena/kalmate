<script setup lang="ts">
import { canonicalUrl } from '../../utils/seo'

const canonical = canonicalUrl('/terminal/alerts')

usePageSeo('alerts', { canonical })

const { user, ready } = useAccount()
const { startPolling, isPolling, refreshKey } = useAlerts()

// Polling calls /api/alerts/check, which needs a session, so it starts only once an account is known.
watch(user, (current) => {
  if (current && !isPolling.value) startPolling(30000)
}, { immediate: true })
</script>

<template>
  <div class="text-xs text-[#ccc] mb-3 flex items-center gap-2">
    <span class="font-sans">{{ $t('nav.alerts') }}</span>
    <span class="text-[#888] text-[10px] flex items-center gap-1">
      <span :class="isPolling ? 'text-[#00c853]' : 'text-[#888]'" class="text-xs">●</span>
      {{ isPolling ? $t('header.live') : $t('alerts.off') }}
    </span>
  </div>
  <HelpHint topic="alerts" />
  <AlertForm v-if="user" :refresh-key="refreshKey" />
  <SignInPrompt v-else-if="ready" :title="$t('account.promptAlertsTitle')" />
</template>
