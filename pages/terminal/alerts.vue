<script setup lang="ts">
import { canonicalUrl } from '../../utils/seo'

const canonical = canonicalUrl('/terminal/alerts')

usePageSeo('alerts', { canonical })

const { user, ready } = useAccount()
const { startPolling, isPolling, refreshKey } = useAlerts()

/** Browser notification permission: 'unsupported' when the browser has no Notification API. */
const permission = ref<NotificationPermission | 'unsupported'>('default')
onMounted(() => {
  permission.value = 'Notification' in window ? Notification.permission : 'unsupported'
})
async function enableNotifications() {
  if (!('Notification' in window)) return
  try {
    permission.value = await Notification.requestPermission()
  } catch {
    permission.value = Notification.permission
  }
}

// Polling calls /api/alerts/check, which needs a session, so it starts only once an account is known.
watch(user, (current) => {
  if (current && !isPolling.value) startPolling(30000)
}, { immediate: true })
</script>

<template>
  <div class="text-xs text-soft mb-3 flex items-center gap-2">
    <h1 class="font-sans font-normal text-xs">{{ $t('nav.alerts') }}</h1>
    <span class="text-mute text-[10px] flex items-center gap-1" role="status">
      <span :class="isPolling ? 'text-up' : 'text-mute'" class="text-xs" aria-hidden="true">●</span>
      {{ isPolling ? $t('alerts.on') : $t('alerts.off') }}
    </span>
  </div>
  <p class="text-xs text-soft mb-2 max-w-3xl" data-testid="alerts-tab-note">{{ $t('alerts.tabNote') }}</p>
  <div v-if="user" class="mb-3 flex flex-wrap items-center gap-2 text-xs" data-testid="alerts-notifications">
    <button
      v-if="permission === 'default'"
      type="button"
      class="rounded-md border border-line px-3 py-1.5 text-soft hover:border-accent hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
      data-testid="alerts-enable-notifications"
      @click="enableNotifications"
    >
      🔔 {{ $t('alerts.enableNotifications') }}
    </button>
    <span v-else-if="permission === 'granted'" class="text-up" role="status">{{ $t('alerts.notificationsOn') }}</span>
    <span v-else-if="permission === 'denied'" class="text-soft" role="status">{{ $t('alerts.notificationsBlocked') }}</span>
  </div>
  <HelpHint topic="alerts" />
  <AlertForm v-if="user" :refresh-key="refreshKey" />
  <SignInPrompt v-else-if="ready" :title="$t('account.promptAlertsTitle')" />
</template>
