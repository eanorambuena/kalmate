<script setup lang="ts">
import { Check, Minus } from '@lucide/vue'
import { canonicalUrl } from '../../utils/seo'
import { SAMPLE } from '../../utils/landingSample'
import { fmtCurrencyCode } from '../../utils/format'
import { supportMethods } from '../../utils/billing/checkout'
import { trackStep } from '../../composables/useFunnel'
import { PLAN_LIMITS } from '../../utils/billing/plans'
import { BillingError, useBilling, type BillingFailure, type BillingProviderName } from '../../composables/useBilling'

const PRICING_PATH = '/terminal/pricing'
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

const priceFree = computed(() => fmtCurrencyCode(0, locale.value, inChile.value ? 'CLP' : 'USD', 0))

definePageMeta({ bleed: true })
usePageSeo('pricing', { canonical: canonicalUrl(PRICING_PATH) })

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
const otherMethods = computed(() => supportMethods.map(m => ({
  id: m.id,
  url: m.url,
  qr: m.qr,
  email: m.email,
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
  <div class="mx-auto max-w-[90rem] px-5 pb-12 pt-1 xl:grid xl:grid-cols-2 xl:gap-x-20 xl:px-12 xl:pb-16 xl:pt-6">
    <div>
      <h1 data-testid="pricing-title" class="text-balance text-[1.875rem] font-extrabold leading-[1.1] tracking-[-0.025em] text-ink sm:text-5xl xl:text-[3.5rem]">{{ $t('pricing.title') }}</h1>
      <p class="mt-2 max-w-[54ch] text-base leading-normal text-soft xl:mt-4 xl:text-lg">{{ $t('pricing.sub') }}</p>

      <div v-if="status === 'loading'" role="status" class="mt-4 grid grid-cols-2 gap-3" data-testid="pricing-loading">
        <span class="sr-only">{{ $t('pricing.loading') }}</span>
        <div class="skeleton h-[17rem] rounded-[1.5rem]" /><div class="skeleton h-[17rem] rounded-[1.5rem]" />
      </div>

      <div v-else class="mt-4 grid grid-cols-2 gap-3 xl:mt-8 xl:gap-5">
        <div class="flex flex-col rounded-[1.5rem] border bg-panel p-4 xl:p-6" :class="status !== 'pro' ? 'border-mute' : 'border-line'" data-testid="plan-free" :data-current="status !== 'pro'">
          <h2 class="text-base font-bold text-ink xl:text-xl">{{ $t('pricing.free') }}</h2>
          <p class="text-[1.625rem] font-extrabold leading-tight tracking-[-0.02em] tabular-nums text-ink sm:text-4xl">{{ priceFree }}</p>
          <p class="mt-1 text-sm text-soft xl:text-base">{{ $t('pricing.freeNote') }}</p>
          <p v-if="status !== 'pro'" class="mt-auto pt-4 text-base font-bold text-up">{{ $t('pricing.current') }}</p>
        </div>

        <div class="flex flex-col overflow-hidden rounded-[1.5rem] bg-earth text-cream" data-testid="plan-pro" :data-current="status === 'pro'">
          <MountainChart class="h-20 flex-none bg-[rgb(var(--c-far))] sm:h-28" :prices="SAMPLE.prices" :ground="0.84" :top="0.1" :base="0.08" :right="0.02" />
          <div class="flex flex-1 flex-col p-4 pt-2 xl:p-6 xl:pt-3">
            <h2 class="text-base font-bold xl:text-xl">{{ $t('pricing.planPro') }}</h2>
            <p class="text-[1.625rem] font-extrabold leading-tight tracking-[-0.02em] tabular-nums sm:text-4xl">{{ price }}</p>
            <p class="mt-1 text-sm text-dust xl:text-base">{{ $t('pricing.once') }}</p>
            <p v-if="status === 'pro'" class="mt-auto pt-4 text-base font-bold text-glow" data-testid="pro-badge">{{ $t('pricing.youArePro') }}</p>
            <!-- Signed out: sign in first, then come back here. -->
            <NuxtLink v-else-if="status === 'signedOut'" :to="{ path: '/login', query: { redirect: PRICING_PATH } }" class="btn-earth mt-3 px-2" data-testid="get-pro-signin" @click="trackStep('get_pro_click')">{{ $t('pricing.getPro') }}</NuxtLink>
          </div>
        </div>
      </div>

      <p v-if="trialDaysLeft" class="mt-3 text-base font-semibold text-accent" data-testid="trial-active">{{ $t('pricing.trialActive', { days: trialDaysLeft }) }}</p>
      <template v-else-if="status === 'signedOut'">
        <p class="mt-3 text-base font-bold text-accent" data-testid="trial-note">{{ $t('pricing.trialNote') }}</p>
        <p class="mt-0.5 text-[0.9375rem] text-soft">{{ $t('pricing.signInToUpgrade') }}</p>
      </template>

      <!-- Signed in, free: pay with Flow (email required) or PayPal. -->
      <div v-if="status === 'free'" class="mt-3 rounded-[1.5rem] border border-line bg-panel p-4 xl:mt-5 xl:p-6" data-testid="pay-options">
        <h2 class="text-xl font-extrabold text-ink">{{ $t('pricing.getPro') }}</h2>
        <form class="mt-2" novalidate @submit.prevent="payWith('flow')">
          <label for="flow-email" class="mb-1 block text-[0.9375rem] text-soft">{{ $t('pricing.emailLabel') }}</label>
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
            class="field disabled:opacity-50"
            data-testid="flow-email"
          >
          <p v-if="emailError" id="flow-email-error" role="alert" class="mt-1 text-[0.9375rem] text-down">{{ emailError }}</p>
          <button type="submit" :disabled="busy" :aria-busy="pending === 'flow' ? 'true' : 'false'" class="btn-primary mt-3 w-full" data-testid="pay-flow">
            {{ pending === 'flow' ? $t('pricing.redirecting') : `${$t('pricing.payFlow')} · ${priceClp}` }}
          </button>
        </form>
        <button type="button" :disabled="busy" :aria-busy="pending === 'paypal' ? 'true' : 'false'" class="btn-line mt-2 w-full" data-testid="pay-paypal" @click="payWith('paypal')">
          {{ pending === 'paypal' ? $t('pricing.redirecting') : `${$t('pricing.payPaypal')} · ${priceUsd}` }}
        </button>
        <p class="mt-3 text-sm text-mute">{{ $t('pricing.flowNote') }}</p>
      </div>

      <p v-if="failureText" role="alert" class="mt-3 text-base font-semibold text-down" data-testid="billing-error">{{ failureText }}</p>

      <!-- Shown after a cancel succeeds; the plan is already Free by then, so this sits outside the Pro section. -->
      <p v-if="cancelDone" ref="cancelDoneEl" role="status" tabindex="-1" class="mt-3 text-base font-semibold text-up focus:outline-none" data-testid="cancel-done">{{ $t('pricing.cancelDone') }}</p>

      <!-- Manage (Pro only) -->
      <section v-if="status === 'pro'" class="mt-3 rounded-[1.5rem] border border-line bg-panel p-4 xl:mt-5 xl:p-6" data-testid="manage-subscription" aria-labelledby="manage-heading">
        <h2 id="manage-heading" class="text-xl font-extrabold text-ink">{{ $t('pricing.manage') }}</h2>
        <p class="mt-1 text-base text-soft">{{ $t('pricing.manageNote') }}</p>
        <button v-if="!cancelOpen" ref="cancelOpenBtn" type="button" class="btn-line mt-4" :disabled="busy" data-testid="cancel-open" @click="askCancel">{{ $t('pricing.cancel') }}</button>
        <div v-else class="mt-4 border-t border-line pt-4" role="group" aria-labelledby="cancel-confirm-title">
          <p id="cancel-confirm-title" ref="cancelConfirmTitle" tabindex="-1" class="text-lg font-bold text-ink focus:outline-none">{{ $t('pricing.cancelConfirmTitle') }}</p>
          <p class="mt-1 text-base text-soft">{{ $t('pricing.cancelConfirmBody') }}</p>
          <div class="mt-4 flex flex-wrap gap-2">
            <button type="button" class="btn bg-down text-sky" :disabled="busy" :aria-busy="busy ? 'true' : 'false'" data-testid="cancel-confirm" @click="confirmCancel">{{ busy ? $t('pricing.cancelling') : $t('pricing.cancelConfirm') }}</button>
            <button type="button" class="btn-line" :disabled="busy" @click="keepCancel">{{ $t('pricing.cancelKeep') }}</button>
          </div>
        </div>
      </section>
    </div>

    <div class="mt-5 xl:mt-2">
      <table class="w-full text-ink">
        <caption class="sr-only">{{ $t('pricing.comparison') }}</caption>
        <thead>
          <tr class="text-[0.9375rem]">
            <th scope="col" class="pb-2 text-left font-medium text-mute">{{ $t('pricing.functions') }}</th>
            <th scope="col" class="w-[4.75rem] pb-2 text-center font-bold sm:w-28">{{ $t('pricing.free') }}</th>
            <th scope="col" class="w-[5.75rem] pb-2 text-center font-bold text-accent sm:w-28">{{ $t('pricing.planPro') }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="f in features" :key="f.label" data-testid="pricing-row" class="border-t border-line">
            <th scope="row" class="py-2.5 pr-3 text-left text-base font-normal leading-snug xl:py-3.5">{{ f.label }}</th>
            <td v-for="col in (['free', 'pro'] as const)" :key="col" class="text-center text-[0.9375rem] font-bold">
              <template v-if="typeof f[col] === 'string'">{{ f[col] }}</template>
              <template v-else>
                <component :is="f[col] ? Check : Minus" class="mx-auto h-5 w-5" :class="!f[col] ? 'text-mute' : col === 'pro' ? 'text-accent' : 'text-ink'" :stroke-width="f[col] ? 3 : 2" aria-hidden="true" />
                <span class="sr-only">{{ $t(f[col] ? 'pricing.includedIn' : 'pricing.notIncludedIn', { plan: $t(col === 'pro' ? 'pricing.planPro' : 'pricing.planFree') }) }}</span>
              </template>
            </td>
          </tr>
        </tbody>
      </table>

      <details class="mt-6 border-t border-line" data-testid="other-ways">
        <summary class="flex min-h-[3rem] cursor-pointer items-center text-base font-bold text-accent underline-offset-4 hover:underline">{{ $t('pricing.otherWays') }}</summary>
        <p class="text-base text-soft">{{ $t('pricing.otherNote') }}</p>
        <ul class="mt-2">
          <li v-for="m in otherMethods" :key="m.id" class="border-t border-line py-3">
            <a :href="m.url" target="_blank" rel="noopener noreferrer" class="inline-flex min-h-[2.75rem] items-center text-base font-bold text-ink underline underline-offset-4">{{ m.name }}: {{ m.actionLabel }}</a>
            <p class="text-[0.9375rem] text-soft">{{ m.desc }}</p>
            <p v-if="m.email" class="mt-1 text-[0.9375rem] text-soft">{{ $t('pricing.manual') }} <span class="break-all font-bold text-ink">{{ m.email }}</span></p>
            <img v-if="m.qr" :src="m.qr" :alt="$t('pricing.qrAlt')" class="mt-2 h-36 w-36 rounded-xl">
          </li>
        </ul>
      </details>
    </div>
  </div>
</template>
