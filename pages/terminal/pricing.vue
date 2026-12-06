<script setup lang="ts">
import { canonicalUrl } from '../../utils/seo'
import { fmtCurrencyCode } from '../../utils/format'
const { t, locale } = useI18n()
const PRO = 'PRO'
// One-time price, formatted per language (en "USD 9.99", es "USD 9,99").
const price = computed(() => fmtCurrencyCode(9.99, locale.value, 'USD'))
import { honorProvider, createCheckout, type CheckoutEvent, type CheckoutState } from '../../utils/billing/checkout'

const canonical = canonicalUrl('/terminal/pricing')

usePageSeo('pricing', { canonical })

const { plan, setPlan } = usePlan()
const account = useAccount()
const provider = honorProvider
// The machine holds the state; this ref mirrors it so the template re-renders.
const machine = createCheckout(provider, setPlan)
const checkout = shallowRef<CheckoutState>(machine.state)
/** Outcome of the last activation attempt that did not activate Pro. */
const notice = ref<'' | 'pending' | 'failed'>('')
const step = computed(() => checkout.value.step)
const selectedMethod = computed(() => (checkout.value.step === 'activate' ? checkout.value.methodId : ''))

function send(event: CheckoutEvent) {
  machine.send(event)
  checkout.value = machine.state
  notice.value = ''
}

const goToMethods = () => send({ type: 'upgrade' })
const selectMethod = (id: string) => send({ type: 'selectMethod', methodId: id })
const back = () => send({ type: 'back' })

async function activatePro() {
  const result = await machine.activate()
  checkout.value = machine.state
  notice.value = result.status === 'active' ? '' : result.status
}

/** Provider data plus translated text, looked up by method id. */
const methods = computed(() => provider.methods.map(m => ({
  id: m.id,
  icon: m.icon,
  color: m.color,
  bgColor: m.color + '10',
  action: m.url,
  email: m.email,
  qr: m.qr,
  name: m.id === 'github' ? 'GitHub Sponsors' : t(`pricing.methods.${m.id}.name`),
  desc: t(`pricing.methods.${m.id}.desc`),
  details: t(`pricing.methods.${m.id}.details`, { price: price.value }),
  actionLabel: t(`pricing.methods.${m.id}.action`),
})))
const current = computed(() => methods.value.find(m => m.id === selectedMethod.value))

const features = computed(() => [
  { free: true, pro: true, label: t('pricing.features.f0') },
  { free: true, pro: true, label: t('pricing.features.f1') },
  { free: false, pro: true, label: t('pricing.features.f2') },
  { free: false, pro: true, label: t('pricing.features.f3') },
  { free: true, pro: true, label: t('pricing.features.f4') },
  { free: true, pro: true, label: t('pricing.features.f5') },
  { free: false, pro: true, label: t('pricing.features.f6') },
  { free: true, pro: true, label: t('pricing.features.f7') },
])
</script>

<template>
  <div class="min-h-screen bg-[#0a0a0a] py-16 px-6">
    <div class="max-w-4xl mx-auto">

      <!-- Signed in: the account's stored plan is the only plan, so say so instead of a silent no-op. -->
      <p v-if="account.user.value" class="mb-6 text-center text-xs text-[#ccc]" data-testid="account-plan-note">
        {{ $t('account.planManagedNote') }}
      </p>

      <!-- Plans -->
      <div v-if="step === 'plans'" data-testid="pricing-plans">
        <div class="text-center mb-12">
          <p class="text-[#00c853] text-xs font-mono tracking-widest mb-3">{{ $t('nav.pricing') }}</p>
          <h1 data-testid="pricing-title" class="text-4xl font-bold text-white mb-3">{{ $t('pricing.title') }}</h1>
          <p class="text-[#aaa] text-sm">{{ $t('pricing.sub') }}</p>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-2xl mx-auto">
          <div
            class="bg-[#111] border rounded-2xl p-8 cursor-pointer transition-all duration-200"
            :class="plan === 'free' ? 'border-[#00c853] ring-1 ring-[#00c853]/30' : 'border-[#222] hover:border-[#333]'"
            data-testid="plan-free"
            :data-current="plan === 'free'"
            @click="setPlan('free')"
          >
            <p class="text-[#aaa] text-xs font-mono tracking-widest mb-2">{{ $t('pricing.free') }}</p>
            <p class="text-4xl font-bold text-white mb-1">$0</p>
            <p class="text-[#aaa] text-sm mb-6">{{ $t('pricing.freeNote') }}</p>
            <button
              class="w-full py-2.5 rounded-lg text-sm font-bold transition-all"
              :class="plan === 'free' ? 'bg-[#00c853] text-black' : 'bg-[#1a1a1a] text-[#aaa] hover:text-white'"
            >
              {{ plan === 'free' ? $t('pricing.current') : $t('pricing.downgrade') }}
            </button>
          </div>

          <div
            data-testid="plan-pro"
            :data-current="plan === 'pro'"
            class="bg-[#111] border rounded-2xl p-8 transition-all duration-200 relative overflow-hidden"
            :class="plan === 'pro' ? 'border-[#ff69b4] ring-1 ring-[#ff69b4]/30' : 'border-[#222]'"
          >
            <div class="absolute top-0 right-0 bg-[#ff69b4]/10 text-[#ff69b4] text-[10px] font-bold px-3 py-1 rounded-bl-lg">
              {{ PRO }}
            </div>
            <p class="text-[#aaa] text-xs font-mono tracking-widest mb-2">{{ PRO }}</p>
            <p class="text-4xl font-bold text-white mb-1">{{ price }}</p>
            <p class="text-[#aaa] text-sm mb-1">{{ $t('pricing.once') }}</p>
            <p class="text-[#aaa] text-sm mb-6">{{ $t('pricing.unlock') }}</p>
            <button
              v-if="plan !== 'pro'"
              class="w-full py-2.5 rounded-lg text-sm font-bold bg-[#ff69b4] text-black hover:bg-[#ff85c8] transition-all"
              data-testid="upgrade"
              @click="goToMethods"
            >
              {{ $t('pricing.upgrade') }}
            </button>
            <button
              v-else
              class="w-full py-2.5 rounded-lg text-sm font-bold bg-[#ff69b4] text-black"
            >
              {{ $t('pricing.current') }}
            </button>
          </div>
        </div>

        <div class="max-w-2xl mx-auto mt-10 bg-[#111] border border-[#222] rounded-2xl p-6">
          <p class="text-white font-bold text-sm mb-4">{{ $t('pricing.comparison') }}</p>
          <div class="space-y-3">
            <div v-for="f in features" :key="f.label" class="flex items-center justify-between text-sm">
              <span class="text-[#ccc]">{{ f.label }}</span>
              <div class="flex items-center gap-4 text-xs">
                <span :class="f.free ? 'text-[#00c853]' : 'text-[#444]'">{{ f.free ? '✓' : '—' }}</span>
                <span :class="f.pro ? 'text-[#ff69b4]' : 'text-[#444]'">{{ f.pro ? '✓' : '—' }}</span>
              </div>
            </div>
          </div>
          <div class="flex justify-end gap-4 text-[10px] text-[#aaa] mt-3 pt-3 border-t border-[#222]">
            <span>{{ $t('pricing.free') }}</span>
            <span>{{ PRO }}</span>
          </div>
        </div>
      </div>

      <!-- Payment Methods -->
      <div v-if="step === 'methods'" data-testid="pricing-methods">
        <button class="text-[#aaa] hover:text-white text-xs mb-8 transition-colors" data-testid="back" @click="back">{{ $t('pricing.backPlans') }}</button>
        <div class="text-center mb-10">
          <p class="text-[#ff69b4] text-xs font-mono tracking-widest mb-3">{{ $t('pricing.upgradeKicker') }}</p>
          <h2 class="text-3xl font-bold text-white mb-2">{{ $t('pricing.chooseMethod') }}</h2>
          <p class="text-[#aaa] text-sm">{{ $t('pricing.methodsSub') }}</p>
        </div>
        <div class="max-w-lg mx-auto space-y-4">
          <div
            v-for="m in methods" :key="m.id"
            class="bg-[#111] border border-[#222] rounded-2xl p-6 hover:border-[#333] transition-all cursor-pointer"
            :data-testid="`method-${m.id}`"
            @click="selectMethod(m.id)"
          >
            <div class="flex items-center gap-4">
              <div class="w-12 h-12 rounded-xl flex items-center justify-center text-xl font-bold" :style="{ background: m.bgColor, color: m.color }">
                {{ m.icon }}
              </div>
              <div>
                <p class="text-white font-bold text-sm">{{ m.name }}</p>
                <p class="text-[#aaa] text-xs">{{ m.desc }}</p>
              </div>
              <div class="ml-auto text-[#aaa]">→</div>
            </div>
          </div>
        </div>
      </div>

      <!-- Activation -->
      <div v-if="step === 'activate'" data-testid="pricing-activate">
        <button class="text-[#aaa] hover:text-white text-xs mb-8 transition-colors" data-testid="back" @click="back">{{ $t('pricing.backMethods') }}</button>
        <div class="max-w-md mx-auto bg-[#111] border border-[#222] rounded-2xl p-8 text-center">
          <div class="w-16 h-16 rounded-2xl flex items-center justify-center text-2xl font-bold mx-auto mb-4" :style="{ background: current?.bgColor, color: current?.color }">
            {{ current?.icon }}
          </div>
          <h3 class="text-white font-bold text-lg mb-2">{{ current?.name }}</h3>
          <p class="text-[#aaa] text-sm mb-6">{{ current?.details }}</p>

          <div v-if="current?.qr" class="bg-[#0a0a0a] border border-[#333] rounded-xl p-4 mb-6">
            <img :src="current.qr" :alt="'QR MACH'" class="w-48 h-48 mx-auto rounded-lg mb-4">
            <p class="text-[#aaa] text-xs mb-1 text-center">{{ $t('pricing.manual') }}</p>
            <p class="text-white font-mono text-sm break-all text-center">{{ current.email }}</p>
            <p class="text-[#aaa] text-xs mt-2 text-center">{{ $t('pricing.amount', { price }) }}</p>
          </div>

          <a
            v-if="current?.action"
            :href="current?.action"
            target="_blank"
            rel="noopener noreferrer"
            class="block w-full py-3 rounded-xl text-sm font-bold text-center mb-4 transition-all no-underline"
            :style="{ background: current?.color + '20', color: current?.color, border: '1px solid ' + current?.color + '40' }"
          >
            {{ current?.actionLabel }} →
          </a>

          <div class="border-t border-[#222] pt-5 mt-5">
            <p class="text-[#aaa] text-xs mb-3">{{ $t('pricing.already') }}</p>
            <button
              class="w-full py-3 rounded-xl text-sm font-bold bg-[#ff69b4] text-black hover:bg-[#ff85c8] transition-all"
              data-testid="activate-pro"
              @click="activatePro"
            >
              {{ $t('pricing.activate') }}
            </button>
            <p
              v-if="notice"
              role="status"
              data-testid="activation-notice"
              :data-status="notice"
              class="text-xs mt-3"
              :class="notice === 'failed' ? 'text-[#ff1744]' : 'text-[#ffab00]'"
            >{{ $t(`pricing.${notice}`) }}</p>
            <p class="text-[#aaa] text-[10px] mt-3">{{ $t('pricing.honor') }}</p>
          </div>
        </div>
      </div>

    </div>
  </div>
</template>
