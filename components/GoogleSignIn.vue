<script setup lang="ts">
import { useEngineError } from '../composables/useEngineError'

/**
 * Google's own button. Nothing is drawn, and nothing is loaded from Google, unless the server has a
 * client id. With `link` it adds Google to the signed-in account instead of signing in.
 */
const props = defineProps<{ link?: boolean }>()
const emit = defineEmits<{ done: []; error: [message: string] }>()

const SCRIPT = 'https://accounts.google.com/gsi/client'
const { t, locale } = useI18n()
const { theme } = useTheme()
const engineError = useEngineError()

const host = ref<HTMLElement | null>(null)
const clientId = ref<string | null>(null)
const linked = ref(false)
const nonce = ref('')

function loadScript(): Promise<void> {
  if ((window as any).google?.accounts?.id) return Promise.resolve()
  return new Promise((resolve, reject) => {
    const script = document.createElement('script')
    script.src = SCRIPT
    script.async = true
    script.onload = () => resolve()
    script.onerror = () => { script.remove(); reject(new Error('gsi')) }
    document.head.appendChild(script)
  })
}

async function send(response: { credential: string }) {
  try {
    await $fetch('/api/auth/google', { method: 'POST', body: { credential: response.credential, link: props.link === true } })
    if (props.link) linked.value = true
    emit('done')
  } catch (err) {
    const body = (err as any)?.data
    emit('error', engineError({ errorCode: body?.data?.code ?? body?.code, error: body?.statusMessage ?? t('account.signedOut') }))
    await setup()
  }
}

function draw() {
  const google = (window as any).google?.accounts?.id
  if (!google || !host.value || !clientId.value || (props.link && linked.value)) return
  google.initialize({ client_id: clientId.value, nonce: nonce.value, callback: send })
  host.value.replaceChildren()
  google.renderButton(host.value, {
    theme: theme.value === 'night' ? 'filled_black' : 'outline',
    size: 'large',
    shape: 'pill',
    text: 'continue_with',
    locale: locale.value,
    width: Math.min(400, host.value.clientWidth || 320),
  })
}

/** Asks for a fresh nonce and (re)draws the button. */
async function setup() {
  try {
    const info = await $fetch<{ clientId: string | null; nonce: string | null; linked: boolean }>('/api/auth/google')
    if (!info.clientId) return
    linked.value = info.linked
    nonce.value = info.nonce ?? ''
    clientId.value = info.clientId
    await nextTick()
    await loadScript()
    draw()
  } catch {
    // Username and password still work without the button.
  }
}

onMounted(setup)
watch([theme, locale], draw)
</script>

<template>
  <div v-if="clientId" data-testid="google-signin">
    <p v-if="link && linked" class="text-base text-soft" data-testid="google-linked">{{ $t('account.googleLinked') }}</p>
    <template v-else>
      <p v-if="link" class="mb-2 text-base text-soft">{{ $t('account.googleConnect') }}</p>
      <!-- Google draws inside an iframe; color-scheme keeps its background from turning white at night. -->
      <div ref="host" class="flex min-h-[2.75rem] justify-center [color-scheme:light]" />
      <p v-if="!link" class="mt-4 flex items-center gap-3 text-sm text-mute" aria-hidden="true">
        <span class="h-px flex-1 bg-current opacity-30" />{{ $t('account.or') }}<span class="h-px flex-1 bg-current opacity-30" />
      </p>
    </template>
  </div>
</template>
