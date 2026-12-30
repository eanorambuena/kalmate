<script setup lang="ts">
import { useEngineError } from '../composables/useEngineError'
import { safeRedirect } from '../composables/safeRedirect'
import { sampleView } from '../utils/landingSample'
import { Check } from '@lucide/vue'

const { t } = useI18n()
const route = useRoute()
const { user, refresh, logout } = useAccount()
const engineError = useEngineError()

usePageSeo('login', { noindex: true })
const view = sampleView('login', 63)

const mode = ref<'login' | 'register'>(route.query.mode === 'register' ? 'register' : 'login')
const username = ref('')
const password = ref('')
const error = ref('')
const busy = ref(false)
const notice = ref('')

/** `?redirect=` (or the older `?next=`), validated as a same-site path; anything else falls back to the portfolio. */
function safeNext(): string {
  const raw = typeof route.query.redirect === 'string' ? route.query.redirect : route.query.next
  return safeRedirect(raw, '/terminal/portfolio')
}

function messageFrom(err: unknown): string {
  const body = (err as any)?.data
  return engineError({
    errorCode: (body?.data?.code ?? body?.code) as any,
    errorParams: body?.data?.params ?? body?.params,
    error: body?.statusMessage ?? t('account.signedOut'),
  })
}

async function submit() {
  error.value = ''
  notice.value = ''
  busy.value = true
  try {
    const endpoint = mode.value === 'login' ? '/api/auth/login' : '/api/auth/register'
    await $fetch(endpoint, { method: 'POST', body: { username: username.value, password: password.value } })
    password.value = ''
    await signedIn()
  } catch (err) {
    error.value = messageFrom(err)
  } finally {
    busy.value = false
  }
}

async function signedIn() {
  error.value = ''
  await refresh()
  await navigateTo(safeNext())
}

async function signOut() {
  await logout()
  notice.value = t('account.signedOut')
}

function toggleMode() {
  mode.value = mode.value === 'login' ? 'register' : 'login'
  error.value = ''
}
</script>

<template>
  <div class="grid min-h-[calc(100dvh-3.75rem)] xl:min-h-[calc(100dvh-4.5rem)] xl:grid-cols-[minmax(0,34rem)_1fr]">
    <div class="px-5 pb-8 pt-3 sm:mx-auto sm:w-full sm:max-w-[30rem] xl:mx-0 xl:max-w-none xl:self-center xl:px-12 xl:py-12">
      <h1 class="text-balance text-[1.875rem] font-extrabold leading-[1.1] tracking-[-0.025em] text-ink sm:text-4xl" data-testid="account-heading">
        {{ user ? $t('account.title') : mode === 'register' ? $t('account.registerHeading') : $t('account.loginHeading') }}
      </h1>

      <div v-if="user" data-testid="account-signed-in">
        <p class="mt-2 text-lg text-soft">{{ $t('account.signedInAs', { name: user.username }) }}</p>
        <GoogleSignIn link class="mt-5" @done="error = ''" @error="error = $event" />
        <p v-if="error" role="alert" class="mt-3 text-base font-semibold text-down">{{ error }}</p>
        <div class="mt-5 flex flex-wrap gap-2">
          <NuxtLink to="/terminal/portfolio" class="btn-primary">{{ $t('nav.portfolio') }}</NuxtLink>
          <button type="button" class="btn-line" data-testid="account-signout" @click="signOut">{{ $t('account.signOut') }}</button>
        </div>
      </div>

      <form v-else novalidate @submit.prevent="submit">
        <ul v-if="mode === 'register'" class="mt-3 space-y-1.5 text-base text-soft" data-testid="account-benefits">
          <li v-for="k in ['free', 'noEmail', 'trial', 'sync']" :key="k" class="flex gap-2.5"><Check class="mt-0.5 h-5 w-5 flex-none text-up" :stroke-width="3" aria-hidden="true" />{{ $t(`account.benefits.${k}`) }}</li>
        </ul>
        <p v-else class="mt-2 text-base leading-relaxed text-soft">{{ $t('account.intro') }}</p>

        <GoogleSignIn class="mt-5" @done="signedIn" @error="error = $event" />

        <label for="account-username" class="mb-1 mt-5 block text-base font-semibold text-ink">{{ $t('account.username') }}</label>
        <input id="account-username" v-model="username" type="text" autocomplete="username" autocapitalize="none" spellcheck="false" maxlength="32" required aria-describedby="account-username-hint" class="field h-12 bg-panel">
        <p id="account-username-hint" class="mt-1 text-sm text-mute">{{ $t('account.usernameHint') }}</p>

        <label for="account-password" class="mb-1 mt-4 block text-base font-semibold text-ink">{{ $t('account.password') }}</label>
        <input id="account-password" v-model="password" type="password" :autocomplete="mode === 'login' ? 'current-password' : 'new-password'" maxlength="128" required aria-describedby="account-password-hint" class="field h-12 bg-panel">
        <p id="account-password-hint" class="mt-1 text-sm text-mute">{{ $t('account.passwordHint') }}</p>

        <p v-if="error" role="alert" class="mt-3 text-base font-semibold text-down">{{ error }}</p>
        <p v-if="notice" role="status" class="mt-3 text-base font-semibold text-up">{{ notice }}</p>

        <button type="submit" :disabled="busy" class="btn-primary mt-5 w-full">{{ mode === 'login' ? $t('account.submitLogin') : $t('account.submitRegister') }}</button>
        <button type="button" class="mt-1 min-h-[2.75rem] w-full text-base font-bold text-accent underline-offset-4 hover:underline" data-testid="account-mode" @click="toggleMode">{{ mode === 'login' ? $t('account.toRegister') : $t('account.toLogin') }}</button>
        <p class="mt-2 text-sm text-mute">{{ $t('account.disclaimer') }}</p>
      </form>
    </div>
    <!-- The mountain fills whatever the form leaves: a strip on phones, the whole right side on wide screens. -->
    <div class="paper flex min-h-[8rem] items-end overflow-hidden xl:rounded-tl-[2.5rem]">
      <MountainChart class="h-full min-h-[8rem] w-full xl:h-[78%]" :prices="view.prices" :trend="view.trend" :ground="0.8" :top="0.06" :base="0.12" />
    </div>
  </div>
</template>
