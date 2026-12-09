<script setup lang="ts">
import { canonicalUrl } from '../../utils/seo'
import { fmtCurrencyCode } from '../../utils/format'
import { honorProvider } from '../../utils/billing/checkout'
import { trackStep } from '../../composables/useFunnel'
import { PLAN_LIMITS } from '../../utils/billing/plans'
import { BillingError, useBilling, type BillingFailure, type BillingProviderName } from '../../composables/useBilling'

const PRICING_PATH = '/terminal/pricing'
const PRO = 'PRO'
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const { t, locale } = useI18n()
// Monthly price: CLP 9,990 through Flow (Chile), USD 9.99 through PayPal. Visitors in Chile
// (Cloudflare's CF-IPCountry header, read during SSR) see the CLP price first; everyone else sees USD.
const PRICE_CLP = 9990
const PRICE_USD = 9.99
const country = useState<string | null>('visitorCountry', () => import.meta.server ? (useRequestHeaders(['cf-ipcountry'])['cf-ipcountry'] ?? null) : null)
const inChile = computed(() => country.value?.toUpperCase() === 'CL')
const priceClp = computed(() => fmtCurrencyCode(PRICE_CLP, locale.value, 'CLP'))
const priceUsd = computed(() => fmtCurrencyCode(PRICE_USD, locale.value, 'USD'))
const price = computed(() => inChile.value ? priceClp.value : priceUsd.value)

const canonical = canonicalUrl(PRICING_PATH)
usePageSeo('pricing', { canonical })

// The plan comes from the server through useAccount. Nothing here reads or writes a local plan.
const account = useAccount()
const { busy, checkout, cancel } = useBilling()

onMounted(() => {
  if (!account.ready.value) void account.refresh()
  trackStep('pricing_view')
})

/** loading until the first /api/auth/me answers, then signedOut, free or pro. */
const status = computed<'loading' | 'signedOut' | 'free' | 'pro'>(() => {
  if (!account.ready.value) return 'loading'
  const user = account.user.value
  if (!user) return 'signedOut'
  // A trial is Pro to the features, but the account can (and should) still subscribe here.
  return user.plan === 'pro' && !user.trialEndsAt ? 'pro' : 'free'
})

/** Whole days left in a running free trial (at least 1), or 0 when there is none. */
const trialDaysLeft = computed(() => {
  const end = account.user.value?.trialEndsAt
  if (!end) return 0
  return Math.max(1, Math.ceil((end - Date.now()) / 86_400_000))
})

const email = ref('')
const emailError = ref('')
const emailInput = ref<HTMLInputElement | null>(null)
const pending = ref<'' | BillingProviderName>('')
const cancelOpen = ref(false)
const cancelDone = ref(false)
const failure = ref<BillingFailure | ''>('')

const failureText = computed(() => (failure.value ? t(`pricing.errors.${failure.value}`) : ''))

async function payWith(provider: BillingProviderName) {
  if (busy.value) return
  failure.value = ''
  let mail: string | undefined
  if (provider === 'flow') {
    mail = email.value.trim()
    if (!EMAIL_RE.test(mail)) {
      emailError.value = t('pricing.emailInvalid')
      emailInput.value?.focus()
      return
    }
  }
  emailError.value = ''
  trackStep('get_pro_click')
  pending.value = provider
  try {
    await checkout(provider, mail)
  } catch (err) {
    failure.value = err instanceof BillingError ? err.failure : 'unknown'
  } finally {
    pending.value = ''
  }
}

const cancelOpenBtn = ref<HTMLButtonElement | null>(null)
const cancelConfirmTitle = ref<HTMLElement | null>(null)
const cancelDoneEl = ref<HTMLElement | null>(null)

// Focus moves with the group: into it when it opens, back to the trigger when the user keeps the subscription.
function askCancel() {
  if (busy.value) return
  failure.value = ''
  cancelDone.value = false
  cancelOpen.value = true
  void nextTick(() => cancelConfirmTitle.value?.focus())
}

function keepCancel() {
  cancelOpen.value = false
  void nextTick(() => cancelOpenBtn.value?.focus())
}

async function confirmCancel() {
  if (busy.value) return
  failure.value = ''
  try {
    await cancel()
    cancelOpen.value = false
    cancelDone.value = true
    // Move focus to the confirmation, so keyboard and screen reader users hear it.
    void nextTick(() => cancelDoneEl.value?.focus())
  } catch (err) {
    failure.value = err instanceof BillingError ? err.failure : 'unknown'
  }
}

/** Honor-system links, kept as a secondary option. They do not change the plan. */
const otherMethods = computed(() => honorProvider.methods.map(m => ({
  id: m.id,
  url: m.url,
  qr: m.qr,
  email: m.email,
  color: m.color,
  name: m.id === 'github' ? 'GitHub Sponsors' : t(`pricing.methods.${m.id}.name`),
  desc: t(`pricing.methods.${m.id}.desc`),
  actionLabel: t(`pricing.methods.${m.id}.action`),
})))

// Every row must stay true: numbers come from PLAN_LIMITS, the same values the server and the saver enforce.
const features = computed(() => {
  const free = PLAN_LIMITS.free
  const pro = PLAN_LIMITS.pro
  return [
    { free: true, pro: true, label: t('pricing.features.f0') },
    { free: true, pro: true, label: t('pricing.features.f1') },
    { free: false, pro: true, label: t('pricing.features.f2') },
    { free: false, pro: true, label: t('pricing.features.f3') },
    { free: t('pricing.perDay', { n: free.aiPerDay }), pro: t('pricing.perDay', { n: pro.aiPerDay }), label: t('pricing.features.f4') },
    { free: String(free.savedPipelines), pro: pro.savedPipelines === null ? t('pricing.unlimited') : String(pro.savedPipelines), label: t('pricing.features.f5') },
    { free: true, pro: true, label: t('pricing.features.f6') },
    { free: true, pro: true, label: t('pricing.features.f7') },
    { free: true, pro: true, label: t('pricing.features.f8') },
  ] as Array<{ free: boolean | string; pro: boolean | string; label: string }>
})
</script>

<template>
  <div class="min-h-screen bg-[#0a0a0a] py-16 px-6">
    <div class="max-w-4xl mx-auto">
      <div class="text-center mb-12">
        <p class="text-[#00c853] text-xs font-mono tracking-widest mb-3">{{ $t('nav.pricing') }}</p>
        <h1 data-testid="pricing-title" class="text-4xl font-bold text-white mb-3">{{ $t('pricing.title') }}</h1>
        <p class="text-[#aaa] text-sm">{{ $t('pricing.sub') }}</p>
      </div>

      <p v-if="status === 'loading'" role="status" class="text-center text-sm text-[#aaa]" data-testid="pricing-loading">
        {{ $t('pricing.loading') }}
      </p>

      <div v-else class="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-2xl mx-auto">
        <!-- Free -->
        <div
          class="bg-[#111] border rounded-2xl p-8"
          :class="status !== 'pro' ? 'border-[#00c853] ring-1 ring-[#00c853]/30' : 'border-[#222]'"
          data-testid="plan-free"
          :data-current="status !== 'pro'"
        >
          <p class="text-[#aaa] text-xs font-mono tracking-widest mb-2">{{ $t('pricing.free') }}</p>
          <p class="text-4xl font-bold text-white mb-1">$0</p>
          <p class="text-[#aaa] text-sm mb-6">{{ $t('pricing.freeNote') }}</p>
          <p v-if="status !== 'pro'" class="text-sm font-bold text-[#00c853]">{{ $t('pricing.current') }}</p>
        </div>

        <!-- Pro -->
        <div
          class="bg-[#111] border rounded-2xl p-8 relative overflow-hidden"
          :class="status === 'pro' ? 'border-[#ff69b4] ring-1 ring-[#ff69b4]/30' : 'border-[#222]'"
          data-testid="plan-pro"
          :data-current="status === 'pro'"
        >
          <p class="text-[#aaa] text-xs font-mono tracking-widest mb-2">{{ PRO }}</p>
          <p class="text-4xl font-bold text-white mb-1">{{ price }}</p>
          <p class="text-[#aaa] text-sm mb-1">{{ $t('pricing.once') }}</p>
          <p class="text-[#aaa] text-sm mb-2">{{ $t('pricing.unlock') }}</p>
          <p v-if="trialDaysLeft" class="text-sm text-[#ffd700] mb-6" data-testid="trial-active">{{ $t('pricing.trialActive', { days: trialDaysLeft }) }}</p>
          <p v-else-if="status === 'signedOut'" class="text-sm text-[#00c853] mb-6" data-testid="trial-note">{{ $t('pricing.trialNote') }}</p>
          <div v-else class="mb-4" />

          <!-- Signed out: sign in first, then come back here. -->
          <template v-if="status === 'signedOut'">
            <p class="text-xs text-[#ccc] mb-3">{{ $t('pricing.signInToUpgrade') }}</p>
            <NuxtLink
              :to="{ path: '/login', query: { redirect: PRICING_PATH } }"
              class="block w-full py-2.5 rounded-lg text-sm font-bold text-center bg-[#ff69b4] text-black hover:bg-[#ff85c8] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#ff69b4]"
              data-testid="get-pro-signin"
              @click="trackStep('get_pro_click')"
            >
              {{ $t('pricing.getPro') }}
            </NuxtLink>
          </template>

          <!-- Signed in, free: pay with Flow (email required) or PayPal. -->
          <div v-else-if="status === 'free'" class="space-y-4" data-testid="pay-options">
            <form class="space-y-2" novalidate @submit.prevent="payWith('flow')">
              <label for="flow-email" class="block text-xs text-[#ccc]">{{ $t('pricing.emailLabel') }}</label>
              <input
                id="flow-email"
                ref="emailInput"
                v-model="email"
                type="email"
                inputmode="email"
                autocomplete="email"
                maxlength="254"
                :disabled="busy"
                :aria-invalid="emailError ? 'true' : 'false'"
                :aria-describedby="emailError ? 'flow-email-error' : undefined"
                class="w-full rounded-md border border-[#2a2a2a] bg-[#0a0a0a] px-3 py-2 text-sm text-white focus:border-[#00c853] focus:outline-none disabled:opacity-50"
                data-testid="flow-email"
              >
              <p v-if="emailError" id="flow-email-error" role="alert" class="text-xs text-[#ff5252]">{{ emailError }}</p>
              <button
                type="submit"
                :disabled="busy"
                :aria-busy="pending === 'flow' ? 'true' : 'false'"
                class="w-full py-2.5 rounded-lg text-sm font-bold bg-[#ff69b4] text-black hover:bg-[#ff85c8] disabled:opacity-50 disabled:cursor-not-allowed"
                data-testid="pay-flow"
              >
                {{ pending === 'flow' ? $t('pricing.redirecting') : `${$t('pricing.payFlow')} · ${priceClp}` }}
              </button>
            </form>
            <button
              type="button"
              :disabled="busy"
              :aria-busy="pending === 'paypal' ? 'true' : 'false'"
              class="w-full py-2.5 rounded-lg text-sm font-bold bg-[#1a1a1a] text-white border border-[#333] hover:border-[#555] disabled:opacity-50 disabled:cursor-not-allowed"
              data-testid="pay-paypal"
              @click="payWith('paypal')"
            >
              {{ pending === 'paypal' ? $t('pricing.redirecting') : `${$t('pricing.payPaypal')} · ${priceUsd}` }}
            </button>
            <p class="text-xs text-[#aaa]">{{ $t('pricing.flowNote') }}</p>
          </div>

          <!-- Signed in, Pro -->
          <div v-else>
            <span
              class="inline-block rounded-full bg-[#ff69b4]/10 px-3 py-1 text-xs font-bold text-[#ff69b4]"
              data-testid="pro-badge"
            >
              {{ $t('pricing.youArePro') }}
            </span>
          </div>
        </div>
      </div>

      <p
        v-if="failureText"
        role="alert"
        class="max-w-2xl mx-auto mt-4 text-center text-xs text-[#ff5252]"
        data-testid="billing-error"
      >
        {{ failureText }}
      </p>

      <!-- Shown after a cancel succeeds; the plan is already Free by then, so this sits outside the Pro section. -->
      <p
        v-if="cancelDone"
        role="status"
        class="max-w-2xl mx-auto mt-8 text-xs text-[#00c853]"
        ref="cancelDoneEl"
        tabindex="-1"
        data-testid="cancel-done"
      >
        {{ $t('pricing.cancelDone') }}
      </p>

      <!-- Manage (Pro only) -->
      <section
        v-if="status === 'pro'"
        class="max-w-2xl mx-auto mt-8 bg-[#111] border border-[#222] rounded-2xl p-6"
        data-testid="manage-subscription"
        aria-labelledby="manage-heading"
      >
        <h2 id="manage-heading" class="text-white font-bold text-sm mb-2">{{ $t('pricing.manage') }}</h2>
        <p class="text-[#aaa] text-xs mb-4">{{ $t('pricing.manageNote') }}</p>

        <div v-if="!cancelOpen">
          <button
            type="button"
            class="rounded-lg border border-[#333] px-4 py-2 text-sm text-[#ccc] hover:text-white hover:border-[#555] disabled:opacity-50"
            :disabled="busy"
            ref="cancelOpenBtn"
            data-testid="cancel-open"
            @click="askCancel"
          >
            {{ $t('pricing.cancel') }}
          </button>
        </div>

        <div v-else class="rounded-lg border border-[#ff1744]/40 p-4" role="group" aria-labelledby="cancel-confirm-title">
          <p id="cancel-confirm-title" ref="cancelConfirmTitle" tabindex="-1" class="text-sm font-bold text-white mb-1 focus:outline-none">{{ $t('pricing.cancelConfirmTitle') }}</p>
          <p class="text-xs text-[#aaa] mb-4">{{ $t('pricing.cancelConfirmBody') }}</p>
          <div class="flex flex-wrap gap-2">
            <button
              type="button"
              class="rounded-lg bg-[#ff1744] px-4 py-2 text-sm font-bold text-white disabled:opacity-50"
              :disabled="busy"
              :aria-busy="busy ? 'true' : 'false'"
              data-testid="cancel-confirm"
              @click="confirmCancel"
            >
              {{ busy ? $t('pricing.cancelling') : $t('pricing.cancelConfirm') }}
            </button>
            <button
              type="button"
              class="rounded-lg border border-[#333] px-4 py-2 text-sm text-[#ccc] hover:text-white disabled:opacity-50"
              :disabled="busy"
              @click="keepCancel"
            >
              {{ $t('pricing.cancelKeep') }}
            </button>
          </div>
        </div>
      </section>

      <div class="max-w-2xl mx-auto mt-10 bg-[#111] border border-[#222] rounded-2xl p-6">
        <p class="text-white font-bold text-sm mb-4">{{ $t('pricing.comparison') }}</p>
        <div class="space-y-3">
          <div v-for="f in features" :key="f.label" data-testid="pricing-row" class="flex items-center justify-between gap-3 text-sm">
            <span class="text-[#ccc]">{{ f.label }}</span>
            <div class="flex items-center gap-4 text-xs shrink-0">
              <template v-for="col in ([['free', 'planFree', 'text-[#00c853]'], ['pro', 'planPro', 'text-[#ff69b4]']] as const)" :key="col[0]">
                <span v-if="typeof f[col[0]] === 'string'" :class="col[2]" class="font-mono" :aria-label="`${$t(`pricing.${col[1]}`)}: ${f[col[0]]}`">{{ f[col[0]] }}</span>
                <span v-else :class="f[col[0]] ? col[2] : 'text-[#444]'" role="img" :aria-label="f[col[0]] ? $t('pricing.includedIn', { plan: $t(`pricing.${col[1]}`) }) : $t('pricing.notIncludedIn', { plan: $t(`pricing.${col[1]}`) })">{{ f[col[0]] ? '✓' : '—' }}</span>
              </template>
            </div>
          </div>
        </div>
        <div class="flex justify-end gap-4 text-[10px] text-[#aaa] mt-3 pt-3 border-t border-[#222]">
          <span>{{ $t('pricing.free') }}</span>
          <span>{{ PRO }}</span>
        </div>
      </div>

      <details class="max-w-2xl mx-auto mt-10 bg-[#111] border border-[#222] rounded-2xl p-6" data-testid="other-ways">
        <summary class="cursor-pointer text-sm font-bold text-white">{{ $t('pricing.otherWays') }}</summary>
        <p class="mt-3 mb-4 text-xs text-[#aaa]">{{ $t('pricing.otherNote') }}</p>
        <ul class="space-y-4">
          <li v-for="m in otherMethods" :key="m.id" class="flex flex-col gap-1">
            <a
              :href="m.url"
              target="_blank"
              rel="noopener noreferrer"
              class="text-sm font-bold no-underline hover:underline"
              :style="{ color: m.color }"
            >
              {{ m.name }}: {{ m.actionLabel }}
            </a>
            <p class="text-xs text-[#aaa]">{{ m.desc }}</p>
            <template v-if="m.email">
              <p class="text-xs text-[#aaa]">{{ $t('pricing.manual') }}</p>
              <p class="font-mono text-xs text-white break-all">{{ m.email }}</p>
            </template>
            <img v-if="m.qr" :src="m.qr" :alt="$t('pricing.qrAlt')" class="w-32 h-32 rounded-lg">
          </li>
        </ul>
      </details>
    </div>
  </div>
</template>
