<script setup lang="ts">
import { useEngineError } from '../composables/useEngineError'
import { safeRedirect } from '../composables/safeRedirect'

const { t } = useI18n()
const route = useRoute()
const { user, refresh, logout } = useAccount()
const engineError = useEngineError()

useHead({ title: () => `${t('account.title')} | Kalmate` })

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
    await refresh()
    await navigateTo(safeNext())
  } catch (err) {
    error.value = messageFrom(err)
  } finally {
    busy.value = false
  }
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
  <div class="mx-auto max-w-sm px-1 py-6">
    <h1 class="mb-4 text-lg font-bold text-white" data-testid="account-heading">
      {{ user ? $t('account.title') : mode === 'register' ? $t('account.registerHeading') : $t('account.loginHeading') }}
    </h1>

    <div v-if="user" class="rounded-lg border border-[#2a2a2a] bg-[#111] p-5" data-testid="account-signed-in">
      <p class="mb-4 text-sm text-[#ccc]">{{ $t('account.signedInAs', { name: user.username }) }}</p>
      <div class="flex flex-wrap gap-2">
        <NuxtLink to="/terminal/portfolio" class="rounded-md bg-[#00c853] px-3 py-2 text-sm font-bold text-black hover:brightness-110">
          {{ $t('nav.portfolio') }}
        </NuxtLink>
        <button type="button" class="rounded-md border border-[#2a2a2a] px-3 py-2 text-sm text-[#ccc] hover:text-white" data-testid="account-signout" @click="signOut">
          {{ $t('account.signOut') }}
        </button>
      </div>
    </div>

    <form v-else class="space-y-4 rounded-lg border border-[#2a2a2a] bg-[#111] p-5" @submit.prevent="submit" novalidate>
      <ul v-if="mode === 'register'" class="space-y-1.5 text-xs text-[#ccc]" data-testid="account-benefits">
        <li v-for="k in ['free', 'noEmail', 'trial', 'sync']" :key="k" class="flex gap-2">
          <span class="text-[#00c853]" aria-hidden="true">✓</span>{{ $t(`account.benefits.${k}`) }}
        </li>
      </ul>
      <p v-else class="text-xs text-[#ccc]">{{ $t('account.intro') }}</p>

      <div>
        <label for="account-username" class="mb-1 block text-xs text-[#ccc]">{{ $t('account.username') }}</label>
        <input
          id="account-username"
          v-model="username"
          type="text"
          autocomplete="username"
          autocapitalize="none"
          spellcheck="false"
          maxlength="32"
          required
          :aria-describedby="'account-username-hint'"
          class="w-full rounded-md border border-[#2a2a2a] bg-[#0a0a0a] px-3 py-2 text-sm text-white focus:border-[#00c853] focus:outline-none"
        >
        <p id="account-username-hint" class="mt-1 text-[11px] text-[#999]">{{ $t('account.usernameHint') }}</p>
      </div>

      <div>
        <label for="account-password" class="mb-1 block text-xs text-[#ccc]">{{ $t('account.password') }}</label>
        <input
          id="account-password"
          v-model="password"
          type="password"
          :autocomplete="mode === 'login' ? 'current-password' : 'new-password'"
          maxlength="128"
          required
          :aria-describedby="'account-password-hint'"
          class="w-full rounded-md border border-[#2a2a2a] bg-[#0a0a0a] px-3 py-2 text-sm text-white focus:border-[#00c853] focus:outline-none"
        >
        <p id="account-password-hint" class="mt-1 text-[11px] text-[#999]">{{ $t('account.passwordHint') }}</p>
      </div>

      <p v-if="error" role="alert" class="text-xs text-[#ff5252]">{{ error }}</p>
      <p v-if="notice" role="status" class="text-xs text-[#00c853]">{{ notice }}</p>

      <button
        type="submit"
        :disabled="busy"
        class="w-full rounded-md bg-[#00c853] px-4 py-2.5 text-sm font-bold text-black hover:brightness-110 disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#00c853] focus-visible:ring-offset-2 focus-visible:ring-offset-[#111]"
      >
        {{ mode === 'login' ? $t('account.submitLogin') : $t('account.submitRegister') }}
      </button>

      <button type="button" class="w-full text-center text-xs text-[#2979ff] hover:underline" data-testid="account-mode" @click="toggleMode">
        {{ mode === 'login' ? $t('account.toRegister') : $t('account.toLogin') }}
      </button>
      <p class="text-[11px] text-[#999]">{{ $t('account.disclaimer') }}</p>
    </form>
  </div>
</template>
