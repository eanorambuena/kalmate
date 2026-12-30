<script setup lang="ts">
// Where the payment provider sends the buyer after paying. The webhook makes the plan change, so this
// page polls /api/auth/me (the server's plan, never a local one) until it reads Pro, for up to 60s.
const POLL_MS = 2000
const MAX_MS = 60000

const { t } = useI18n()
const account = useAccount()

definePageMeta({ bleed: true })
useHead({
  title: () => `${t('billing.returnTitle')} | Kalmate`,
  meta: [{ name: 'robots', content: 'noindex' }],
})

type Phase = 'checking' | 'pro' | 'timeout' | 'signedOut'
const phase = ref<Phase>('checking')

let timer: ReturnType<typeof setTimeout> | undefined
let started = 0
let stopped = false

async function poll() {
  if (stopped) return
  try {
    const data = await $fetch<{ user: { plan?: string } | null }>('/api/auth/me')
    if (!data.user) {
      phase.value = 'signedOut'
      return
    }
    if (data.user.plan === 'pro') {
      phase.value = 'pro'
      await account.refresh()
      return
    }
  } catch {
    // A failed check is retried until the time limit, like a plan that has not changed yet.
  }
  if (Date.now() - started >= MAX_MS) {
    phase.value = 'timeout'
    return
  }
  timer = setTimeout(poll, POLL_MS)
}

onMounted(() => {
  started = Date.now()
  void poll()
})

onBeforeUnmount(() => {
  stopped = true
  if (timer) clearTimeout(timer)
})
</script>

<template>
  <NoticePage scene="billing" data-testid="billing-return">
    <!-- One live region that stays in the DOM; only its content changes between phases, so screen readers announce each update. -->
    <div role="status" aria-live="polite" data-testid="return-status">
      <template v-if="phase === 'checking'">
        <h1 class="max-w-[20ch] text-balance text-[2.125rem] font-extrabold leading-[1.08] tracking-[-0.025em] text-ink sm:text-5xl xl:text-6xl" data-testid="return-checking">{{ $t('billing.returnTitle') }}</h1>
        <p class="mt-3 max-w-[48ch] text-lg text-soft xl:text-xl">{{ $t('billing.returnBody') }}</p>
      </template>
      <template v-else-if="phase === 'pro'">
        <h1 class="max-w-[20ch] text-balance text-[2.125rem] font-extrabold leading-[1.08] tracking-[-0.025em] text-ink sm:text-5xl xl:text-6xl" data-testid="return-success">{{ $t('billing.successTitle') }}</h1>
        <p class="mt-3 max-w-[48ch] text-lg text-soft xl:text-xl">{{ $t('billing.successBody') }}</p>
        <NuxtLink to="/terminal" class="btn-primary mt-5">{{ $t('billing.goTerminal') }}</NuxtLink>
      </template>
      <template v-else-if="phase === 'timeout'">
        <h1 class="max-w-[20ch] text-balance text-[2.125rem] font-extrabold leading-[1.08] tracking-[-0.025em] text-ink sm:text-5xl xl:text-6xl" data-testid="return-timeout">{{ $t('billing.timeoutTitle') }}</h1>
        <p class="mt-3 max-w-[48ch] text-lg text-soft xl:text-xl">{{ $t('billing.timeoutBody') }}</p>
        <NuxtLink to="/terminal" class="btn-primary mt-5">{{ $t('billing.goTerminal') }}</NuxtLink>
      </template>
      <template v-else>
        <h1 class="max-w-[20ch] text-balance text-[2.125rem] font-extrabold leading-[1.08] tracking-[-0.025em] text-ink sm:text-5xl xl:text-6xl" data-testid="return-signed-out">{{ $t('billing.signedOutTitle') }}</h1>
        <p class="mt-3 max-w-[48ch] text-lg text-soft xl:text-xl">{{ $t('billing.signedOutBody') }}</p>
        <NuxtLink :to="{ path: '/login', query: { redirect: '/terminal/pricing' } }" class="btn-primary mt-5">{{ $t('billing.signIn') }}</NuxtLink>
      </template>
    </div>
  </NoticePage>
</template>
