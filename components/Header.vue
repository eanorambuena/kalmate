<template>
  <header role="banner" class="bg-[#111] border-b border-[#2a2a2a] px-4 py-2 flex items-center justify-between sticky top-0 z-50 backdrop-blur-xl bg-[#111]/95">
    <div class="flex items-center gap-4 md:gap-6 min-w-0">
      <NuxtLink to="/" class="text-[#00c853] font-bold text-lg tracking-wider shrink-0" :aria-label="$t('header.home')">
        KALMATE<span class="text-[#ccc]" aria-hidden="true">⌘</span>
      </NuxtLink>
      <div class="hidden xl:block flex-1 min-w-[9rem] max-w-md">
        <SearchBar />
      </div>
      <nav class="hidden xl:flex gap-1 text-sm" :aria-label="$t('header.mainNav')">
        <NuxtLink
          v-for="link in navLinks" :key="link.to"
          :to="link.to"
          class="whitespace-nowrap px-1.5 xl:px-2 2xl:px-3 py-1.5 rounded-md text-[#ccc] hover:text-white hover:bg-white/5 transition-all duration-200 flex items-center gap-1.5"
          :class="{ 'text-white bg-white/5': isActive(link.to) }"
          :aria-current="isActive(link.to) ? 'page' : undefined"
        >
          {{ $t(link.label) }}
          <span class="hidden min-[1800px]:inline text-[#ccc] text-[10px] font-mono" aria-hidden="true">[{{ link.key }}]</span>
        </NuxtLink>
      </nav>
    </div>
    <div class="flex items-center gap-3 shrink-0">
      <div class="flex items-center gap-2 text-xs" data-testid="account-indicator">
        <!-- Narrow screens keep only the icon so the nav has room; the name and plan show from 2xl. -->
        <template v-if="account.user.value">
          <span class="hidden 2xl:inline max-w-[8rem] truncate text-[#ccc]" :title="account.user.value.username">{{ account.user.value.username }}</span>
          <span class="hidden 2xl:inline text-[10px] font-mono text-[#00c853]" data-testid="account-plan">{{ (account.user.value.plan ?? 'free').toUpperCase() }}</span>
          <button
            type="button"
            class="whitespace-nowrap rounded-md px-2 py-1 text-[#ccc] hover:bg-white/5 hover:text-white"
            :aria-label="$t('account.signOut')"
            :title="$t('account.signOut')"
            @click="account.logout()"
          >
            <span class="hidden 2xl:inline">{{ $t('account.signOut') }}</span>
            <span class="2xl:hidden" aria-hidden="true">⎋</span>
          </button>
        </template>
        <NuxtLink
          v-else
          to="/login"
          class="whitespace-nowrap rounded-md px-2 py-1 text-[#00c853] hover:bg-white/5"
          :aria-label="$t('account.signIn')"
          :title="$t('account.signIn')"
        >
          <span class="hidden 2xl:inline">{{ $t('account.signIn') }}</span>
          <span class="2xl:hidden" aria-hidden="true">👤</span>
        </NuxtLink>
      </div>
      <LanguageSwitcher class="hidden xl:block" testid="language-switcher" />
      <button
        ref="menuButton"
        type="button"
        class="xl:hidden text-[#ccc] hover:text-white transition-colors p-2 -m-1"
        @click="mobileOpen = !mobileOpen"
        :aria-label="mobileOpen ? $t('header.closeMenu') : $t('header.openMenu')"
        :aria-expanded="mobileOpen"
        aria-controls="mobile-drawer"
        data-testid="menu-toggle"
      >
        <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
          <path v-if="!mobileOpen" stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 6h16M4 12h16M4 18h16" />
          <path v-else stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
        </svg>
      </button>
      <a
        v-if="monetization.githubSponsors.enabled"
        :href="monetization.githubSponsors.url"
        target="_blank"
        rel="noopener noreferrer"
        class="hidden 2xl:inline-flex items-center gap-1 text-[10px] text-[#ccc] hover:text-[#ff69b4] transition-colors"
        :aria-label="$t('header.sponsorAria')"
      >
        <svg class="w-3 h-3" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="m8 14.25-.345.666a.75.75 0 0 0 .69 0l-.345-.666Zm0 0 .345.666a.75.75 0 0 1-.69 0L8 14.25ZM4.268 2.47a3.72 3.72 0 0 0-3.31 1.34c-1.27 1.7-1 4.04.64 5.78l.02.02.02.02L8 14.25l6.37-4.62.02-.02.02-.02c1.64-1.74 1.91-4.08.64-5.78a3.72 3.72 0 0 0-3.31-1.34 4.9 4.9 0 0 0-3.3 1.73L8 4.69l-.44-.49a4.9 4.9 0 0 0-3.3-1.73h.02Z"/></svg>
        {{ $t('common.sponsor') }}
      </a>
    </div>
  </header>

  <!-- Mobile search -->
  <div class="xl:hidden px-4 py-2 bg-[#111] border-b border-[#2a2a2a]">
    <SearchBar />
  </div>

  <!-- Mobile bottom nav -->
  <nav class="xl:hidden fixed bottom-0 left-0 right-0 z-50 bg-[#111]/95 backdrop-blur-xl border-t border-[#2a2a2a] flex justify-around py-1.5 safe-area-bottom" :aria-label="$t('header.mobileNav')">
    <NuxtLink
      v-for="link in primaryLinks" :key="link.to"
      :to="link.to"
      class="flex min-w-0 flex-1 flex-col items-center gap-0.5 px-1 py-1 rounded-md transition-colors"
      :class="isActive(link.to) ? 'text-[#00c853]' : 'text-[#999] hover:text-[#ccc]'"
      :aria-current="isActive(link.to) ? 'page' : undefined"
    >
      <span class="text-lg" aria-hidden="true">{{ link.icon }}</span>
      <span class="max-w-full truncate text-[10px] font-medium">{{ $t(link.label) }}</span>
    </NuxtLink>
    <button
      type="button"
      class="flex min-w-0 flex-1 flex-col items-center gap-0.5 px-1 py-1 rounded-md transition-colors text-[#999] hover:text-[#ccc]"
      :aria-expanded="mobileOpen"
      aria-controls="mobile-drawer"
      @click="mobileOpen = true"
    >
      <span class="text-lg" aria-hidden="true">⋯</span>
      <span class="max-w-full truncate text-[10px] font-medium">{{ $t('header.more') }}</span>
    </button>
  </nav>

  <!-- Mobile slide-out -->
  <Transition name="fade">
    <div
      v-if="mobileOpen"
      id="mobile-drawer"
      class="fixed inset-0 z-[60] xl:hidden"
      role="dialog"
      aria-modal="true"
      :aria-label="$t('header.mobileNav')"
      data-testid="mobile-drawer"
      @click="mobileOpen = false"
      @keydown.esc="mobileOpen = false"
      @keydown.tab="trapFocus"
    >
      <div class="absolute inset-0 bg-black/60" aria-hidden="true" />
      <div class="absolute right-0 top-0 bottom-0 w-72 max-w-[85vw] overflow-y-auto bg-[#111] border-l border-[#2a2a2a] p-6" @click.stop>
        <button
          ref="drawerClose"
          type="button"
          class="absolute top-3 right-3 p-2 rounded-md text-[#ccc] hover:text-white hover:bg-white/5"
          :aria-label="$t('header.closeMenu')"
          data-testid="drawer-close"
          @click="mobileOpen = false"
        >
          <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" /></svg>
        </button>
        <nav class="flex flex-col gap-2 mt-8" :aria-label="$t('header.mainNav')">
          <NuxtLink
            v-for="link in drawerLinks" :key="link.to"
            :to="link.to"
            class="px-4 py-3 rounded-lg text-[#ccc] hover:bg-white/5 hover:text-white transition-colors flex items-center gap-3"
            :class="isActive(link.to) ? 'text-white bg-white/5 border-l-2 border-[#00c853]' : ''"
            :aria-current="isActive(link.to) ? 'page' : undefined"
            @click="mobileOpen = false"
          >
            <span class="text-lg" aria-hidden="true">{{ link.icon }}</span>
            <span class="font-medium">{{ $t(link.label) }}</span>
          </NuxtLink>
        </nav>
        <div class="mt-6 px-4"><LanguageSwitcher testid="language-switcher-mobile" /></div>
      </div>
    </div>
  </Transition>
</template>

<script setup lang="ts">
import { monetization } from '../utils/monetization'
import { watchSessionRecheck } from '../utils/auth/sessionRecheck.ts'

const route = useRoute()
const mobileOpen = ref(false)
const menuButton = ref<HTMLButtonElement | null>(null)
const drawerClose = ref<HTMLButtonElement | null>(null)

// The drawer is a modal dialog: focus moves into it on open and back to the opener on close,
// and any navigation closes it.
let drawerOpener: HTMLElement | null = null
watch(mobileOpen, async (open) => {
  if (open) {
    drawerOpener = document.activeElement as HTMLElement | null
    await nextTick()
    drawerClose.value?.focus()
  } else {
    (drawerOpener ?? menuButton.value)?.focus?.()
  }
})
watch(() => route.path, () => { mobileOpen.value = false })

// Tab and Shift+Tab cycle inside the open drawer instead of reaching the page behind it.
function trapFocus(e: KeyboardEvent) {
  const root = e.currentTarget as HTMLElement | null
  if (!root) return
  const items = Array.from(root.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), select, input, [tabindex]:not([tabindex="-1"])'))
  if (!items.length) return
  const first = items[0]!
  const last = items[items.length - 1]!
  const active = document.activeElement
  if (e.shiftKey && (active === first || !root.contains(active))) {
    e.preventDefault()
    last.focus()
  } else if (!e.shiftKey && (active === last || !root.contains(active))) {
    e.preventDefault()
    first.focus()
  }
}

// The header is on every page, so it is the one place that asks the server who is signed in.
const account = useAccount()
let stopSessionRecheck: (() => void) | undefined
onMounted(() => {
  account.refresh()
  // An expired session drops the Pro UI when the tab is looked at again (throttled to once a minute).
  stopSessionRecheck = watchSessionRecheck({ win: window, doc: document, recheck: () => account.refresh() })
})
onBeforeUnmount(() => { stopSessionRecheck?.() })

const navLinks: Array<{ to: string, label: string, key: string, icon: string, primary?: boolean }> = [
  { to: '/terminal', label: 'nav.market', key: '1', icon: '📊', primary: true },
  { to: '/terminal/portfolio', label: 'nav.portfolio', key: '2', icon: '💼', primary: true },
  { to: '/terminal/screener', label: 'nav.screener', key: '4', icon: '🔍' },
  { to: '/terminal/alerts', label: 'nav.alerts', key: '3', icon: '🔔', primary: true },
  { to: '/terminal/pipeline', label: 'nav.pipeline', key: '5', icon: '🔀', primary: true },
  { to: '/terminal/pricing', label: 'nav.pricing', key: '6', icon: '💎' },
  { to: '/blog', label: 'nav.blog', key: '7', icon: '📝' },
]
// About and Contact sit in the footer on desktop (the header was crowded); the mobile drawer keeps them.
const drawerLinks = [
  ...navLinks,
  { to: '/about', label: 'nav.about', key: '', icon: 'ℹ️' },
  { to: '/contact', label: 'nav.contact', key: '', icon: '✉️' },
]

const primaryLinks = computed(() => navLinks.filter(link => link.primary))

function isActive(to: string) {
  return route.path === to || route.path.startsWith(to + '/')
}
</script>

<style scoped>
.safe-area-bottom {
  padding-bottom: max(0.375rem, env(safe-area-inset-bottom, 0px));
}
</style>
