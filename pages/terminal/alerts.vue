<script setup lang="ts">
import { canonicalUrl } from '../../utils/seo'

const canonical = canonicalUrl('/terminal/alerts')

usePageSeo('alerts', { canonical })

const { startPolling, isPolling, refreshKey } = useAlerts()
onMounted(() => startPolling(30000))
</script>

<template>
  <div class="text-xs text-[#ccc] mb-3 flex items-center gap-2">
    <span class="font-sans">{{ $t('nav.alerts') }}</span>
    <span class="text-[#888] text-[10px] flex items-center gap-1">
      <span :class="isPolling ? 'text-[#00c853]' : 'text-[#888]'" class="text-xs">●</span>
      {{ isPolling ? $t('header.live') : $t('alerts.off') }}
    </span>
  </div>
  <AlertForm :refresh-key="refreshKey" />
</template>
