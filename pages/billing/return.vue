<script setup lang="ts">
// Where the payment provider sends the buyer after paying. The webhook makes the plan change, so this
// page polls /api/auth/me (the server's plan, never a local one) until it reads Pro, for up to 60s.
const POLL_MS = 2000
const MAX_MS = 60000

const { t } = useI18n()
const account = useAccount()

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
  <div class="mx-auto max-w-md px-4 py-16 text-center" data-testid="billing-return">
    <!-- One live region that stays in the DOM; only its content changes between phases, so screen readers announce each update. -->
    <div role="status" aria-live="polite" data-testid="return-status">
      <template v-if="phase === 'checking'">
        <h1 class="mb-3 text-lg font-bold text-white" data-testid="return-checking">
          {{ $t('billing.returnTitle') }}
        </h1>
        <p class="text-sm text-[#ccc]">{{ $t('billing.returnBody') }}</p>
      </template>

      <template v-else-if="phase === 'pro'">
        <h1 class="mb-3 text-lg font-bold text-[#00c853]" data-testid="return-success">
          {{ $t('billing.successTitle') }}
        </h1>
        <p class="mb-6 text-sm text-[#ccc]">{{ $t('billing.successBody') }}</p>
        <NuxtLink
          to="/terminal"
          class="inline-block rounded-md bg-[#00c853] px-4 py-2 text-sm font-bold text-black hover:brightness-110 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#00c853]"
        >
          {{ $t('billing.goTerminal') }}
        </NuxtLink>
      </template>

      <template v-else-if="phase === 'timeout'">
        <h1 class="mb-3 text-lg font-bold text-[#ffab00]" data-testid="return-timeout">
          {{ $t('billing.timeoutTitle') }}
        </h1>
        <p class="mb-6 text-sm text-[#ccc]">{{ $t('billing.timeoutBody') }}</p>
        <NuxtLink to="/terminal" class="text-sm text-[#2979ff] hover:underline">{{ $t('billing.goTerminal') }}</NuxtLink>
      </template>

      <template v-else>
        <h1 class="mb-3 text-lg font-bold text-white" data-testid="return-signed-out">{{ $t('billing.signedOutTitle') }}</h1>
        <p class="mb-6 text-sm text-[#ccc]">{{ $t('billing.signedOutBody') }}</p>
        <NuxtLink
          :to="{ path: '/login', query: { redirect: '/terminal/pricing' } }"
          class="inline-block rounded-md bg-[#00c853] px-4 py-2 text-sm font-bold text-black hover:brightness-110 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#00c853]"
        >
          {{ $t('billing.signIn') }}
        </NuxtLink>
      </template>
    </div>
  </div>
</template>
