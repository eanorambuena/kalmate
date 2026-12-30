<script setup lang="ts">
import { canonicalUrl } from '../../utils/seo'
import { SAMPLE } from '../../utils/landingSample'
import { Bell } from '@lucide/vue'

definePageMeta({ bleed: true })
usePageSeo('alerts', { canonical: canonicalUrl('/terminal/alerts') })

const { formatPrice } = useCurrency()
/** The example shown before signing in: Apple about to cross a round number. */
const LEVEL = 350
const applePrice = SAMPLE.prices[SAMPLE.prices.length - 1]!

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
  <AlertForm v-if="user" :refresh-key="refreshKey">
    <template #status>
      <p class="mt-1 max-w-[60ch] text-base leading-relaxed text-soft" data-testid="alerts-tab-note">
        <span role="status" class="mr-1 inline-flex items-center gap-1.5 font-bold text-ink"><span class="h-2.5 w-2.5 rounded-full" :class="isPolling ? 'bg-up' : 'bg-mute'" aria-hidden="true" />{{ isPolling ? $t('alerts.on') : $t('alerts.off') }}.</span>
        {{ $t('alerts.tabNote') }}
      </p>
      <div class="mt-1 text-base" data-testid="alerts-notifications">
        <button v-if="permission === 'default'" type="button" class="btn-line mt-2 min-h-[2.75rem]" data-testid="alerts-enable-notifications" @click="enableNotifications">
          <Bell class="h-5 w-5" aria-hidden="true" />{{ $t('alerts.enableNotifications') }}
        </button>
        <span v-else-if="permission === 'granted'" class="font-semibold text-up" role="status">{{ $t('alerts.notificationsOn') }}</span>
        <span v-else-if="permission === 'denied'" class="text-soft" role="status">{{ $t('alerts.notificationsBlocked') }}</span>
      </div>
    </template>
  </AlertForm>
  <SignedOutHero v-else-if="ready" :title="$t('alerts.heroTitle')" :intro="$t('alerts.tabNote')" :prompt="$t('account.promptAlertsTitle')" :level="LEVEL">
    <template #example>
      <p class="mt-1 text-[1.75rem] font-extrabold leading-tight tracking-[-0.02em] text-ink xl:text-5xl">{{ $t('alerts.exampleAlert', { target: formatPrice(LEVEL, 'USD') }) }}</p>
      <p class="mt-0.5 text-base text-soft xl:text-lg">{{ $t('alerts.now', { price: formatPrice(applePrice, 'USD'), gap: formatPrice(LEVEL - applePrice, 'USD') }) }}</p>
    </template>
    <template #level>{{ $t('alerts.yourLevel', { target: formatPrice(LEVEL, 'USD', 0) }) }}</template>
  </SignedOutHero>
</template>
