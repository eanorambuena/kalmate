<template>
  <header role="banner" class="sticky top-0 z-50 bg-sky/95 backdrop-blur-xl">
    <div class="mx-auto flex h-[3.75rem] max-w-[90rem] items-center gap-1 pl-5 pr-2.5 xl:h-[4.5rem] xl:gap-6 xl:px-12">
      <NuxtLink to="/" class="mr-auto flex min-h-[2.75rem] shrink-0 items-center rounded-xl xl:mr-0" :aria-label="$t('header.home')">
        <KalmateLogo />
      </NuxtLink>
      <nav class="mr-auto hidden items-center gap-1 xl:flex" :aria-label="$t('header.mainNav')">
        <NuxtLink
          v-for="link in navLinks" :key="link.to"
          :to="link.to"
          class="flex min-h-[2.75rem] items-center gap-1.5 whitespace-nowrap rounded-xl px-3.5 text-[0.9375rem] font-semibold transition-colors"
          :class="isActive(link.to) ? 'bg-primary text-onprimary' : 'text-ink hover:bg-ink/5'"
          :aria-current="isActive(link.to) ? 'page' : undefined"
        >
          {{ $t(link.label) }}
          <span class="hidden min-[1800px]:inline text-[11px] font-medium opacity-60" aria-hidden="true">[{{ link.key }}]</span>
        </NuxtLink>
      </nav>
      <div class="hidden w-56 xl:block 2xl:w-72">
        <SearchBar />
      </div>
      <button
        type="button"
        class="flex h-11 w-11 items-center justify-center rounded-xl text-ink hover:bg-ink/5 xl:hidden"
        :aria-label="$t(searchOpen ? 'header.closeSearch' : 'header.openSearch')"
        :aria-expanded="searchOpen"
        aria-controls="mobile-search"
        data-testid="search-toggle"
        @click="toggleSearch"
      >
        <component :is="searchOpen ? X : Search" class="h-[1.375rem] w-[1.375rem]" aria-hidden="true" />
      </button>
      <div class="flex items-center">
        <LanguageSwitcher class="mr-1 hidden xl:inline-flex" testid="language-switcher" />
        <ThemeToggle />
        <div class="flex items-center gap-1 text-sm" data-testid="account-indicator">
          <!-- Narrow screens keep only the icon; the name and plan show from 2xl. -->
          <template v-if="account.user.value">
            <span class="hidden max-w-[8rem] truncate pl-2 font-semibold text-ink 2xl:inline" :title="account.user.value.username">{{ account.user.value.username }}</span>
            <span class="hidden rounded-md bg-raised px-1.5 py-0.5 text-xs font-bold text-accent 2xl:inline" data-testid="account-plan">{{ (account.user.value.plan ?? 'free').toUpperCase() }}</span>
            <button
              type="button"
              class="flex h-11 w-11 items-center justify-center rounded-xl text-ink hover:bg-ink/5"
              :aria-label="$t('account.signOut')"
              :title="$t('account.signOut')"
              @click="account.logout()"
            >
              <LogOut class="h-[1.375rem] w-[1.375rem]" aria-hidden="true" />
            </button>
          </template>
          <NuxtLink
            v-else
            to="/login"
            class="flex h-11 w-11 items-center justify-center rounded-xl text-ink hover:bg-ink/5"
            :aria-label="$t('account.signIn')"
            :title="$t('account.signIn')"
          >
            <UserRound class="h-[1.375rem] w-[1.375rem]" aria-hidden="true" />
          </NuxtLink>
        </div>
        <button
          v-if="!inTerminal"
          type="button"
          class="flex h-11 w-11 items-center justify-center rounded-xl text-ink hover:bg-ink/5 xl:hidden"
          :aria-label="$t('header.openMenu')"
          :aria-expanded="mobileOpen"
          aria-controls="mobile-drawer"
          data-testid="menu-toggle"
          @click="mobileOpen = true"
        >
          <Menu class="h-6 w-6" aria-hidden="true" />
        </button>
      </div>
    </div>
    <div v-if="searchOpen" id="mobile-search" ref="mobileSearch" class="px-5 pb-3 xl:hidden">
      <SearchBar />
    </div>
  </header>

  <!-- Mobile bottom nav: the deepest layer of earth -->
  <nav v-if="inTerminal" class="fixed inset-x-0 bottom-0 z-50 grid grid-cols-5 bg-deep px-1.5 pt-1.5 safe-area-bottom xl:hidden" :aria-label="$t('header.mobileNav')">
    <NuxtLink
      v-for="link in primaryLinks" :key="link.to"
      :to="link.to"
      class="flex min-h-[3.5rem] min-w-0 flex-col items-center justify-center gap-1 rounded-xl text-[0.8125rem] leading-none transition-colors"
      :class="isActive(link.to) ? 'font-bold text-glow' : 'font-medium text-[#DDBBA5] hover:text-cream'"
      :aria-current="isActive(link.to) ? 'page' : undefined"
    >
      <component :is="link.icon" class="h-6 w-6" :stroke-width="isActive(link.to) ? 2.4 : 1.8" aria-hidden="true" />
      <span class="max-w-full truncate">{{ $t(link.label) }}</span>
    </NuxtLink>
    <button
      type="button"
      class="flex min-h-[3.5rem] min-w-0 flex-col items-center justify-center gap-1 rounded-xl text-[0.8125rem] font-medium leading-none text-[#DDBBA5] transition-colors hover:text-cream"
      :aria-expanded="mobileOpen"
      aria-controls="mobile-drawer"
      data-testid="menu-toggle"
      @click="mobileOpen = true"
    >
      <Menu class="h-6 w-6" :stroke-width="1.8" aria-hidden="true" />
      <span class="max-w-full truncate">{{ $t('header.more') }}</span>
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
      <div class="absolute inset-0 bg-deep/60" aria-hidden="true" />
      <div class="absolute inset-y-0 right-0 flex w-80 max-w-[88vw] flex-col overflow-y-auto bg-panel pb-5" @click.stop>
        <div class="flex h-[3.75rem] flex-none items-center justify-between pl-5 pr-2.5">
          <KalmateLogo />
          <button
            ref="drawerClose"
            type="button"
            class="flex h-11 w-11 items-center justify-center rounded-xl text-ink hover:bg-ink/5"
            :aria-label="$t('header.closeMenu')"
            data-testid="drawer-close"
            @click="mobileOpen = false"
          >
            <X class="h-6 w-6" aria-hidden="true" />
          </button>
        </div>
        <nav class="flex flex-col px-2.5" :aria-label="$t('header.mainNav')">
          <NuxtLink
            v-for="link in drawerLinks" :key="link.to"
            :to="link.to"
            class="flex min-h-[3.25rem] items-center gap-4 rounded-xl px-3 text-[1.0625rem] font-semibold transition-colors"
            :class="isActive(link.to) ? 'bg-primary text-onprimary' : 'text-ink hover:bg-ink/5'"
            :aria-current="isActive(link.to) ? 'page' : undefined"
            @click="mobileOpen = false"
          >
            <component :is="link.icon" class="h-6 w-6 flex-none" :stroke-width="1.8" aria-hidden="true" />
            {{ $t(link.label) }}
          </NuxtLink>
        </nav>
        <div class="mt-auto flex items-center justify-between gap-3 px-5 pt-6">
          <LanguageSwitcher testid="language-switcher-mobile" />
          <a
            v-if="monetization.githubSponsors.enabled"
            :href="monetization.githubSponsors.url"
            target="_blank"
            rel="noopener noreferrer"
            class="inline-flex min-h-[2.75rem] items-center gap-2 text-[0.9375rem] font-semibold text-accent hover:underline"
          >
            <Heart class="h-4 w-4" aria-hidden="true" />
            {{ $t('common.sponsor') }}
          </a>
        </div>
      </div>
    </div>
  </Transition>
</template>

<script setup lang="ts">
import type { Component } from 'vue'
import { Bell, BookOpen, Briefcase, Gem, Heart, Info, ListFilter, LogOut, Mail, Menu, MountainSnow, Search, UserRound, Workflow, X } from '@lucide/vue'
import { monetization } from '../utils/monetization'
import { watchSessionRecheck } from '../utils/auth/sessionRecheck.ts'

const route = useRoute()
const mobileOpen = ref(false)
const searchOpen = ref(false)
// The bottom bar belongs to the terminal; the landing, blog and legal pages get a menu button instead.
const inTerminal = computed(() => route.path.startsWith('/terminal'))
const mobileSearch = ref<HTMLElement | null>(null)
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
    drawerOpener?.focus?.()
  }
})
watch(() => route.path, () => {
  mobileOpen.value = false
  searchOpen.value = false
})

async function toggleSearch() {
  searchOpen.value = !searchOpen.value
  if (!searchOpen.value) return
  await nextTick()
  mobileSearch.value?.querySelector('input')?.focus()
}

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

const navLinks: Array<{ to: string, label: string, key: string, icon: Component, primary?: boolean }> = [
  { to: '/terminal', label: 'nav.market', key: '1', icon: MountainSnow, primary: true },
  { to: '/terminal/portfolio', label: 'nav.portfolio', key: '2', icon: Briefcase, primary: true },
  { to: '/terminal/screener', label: 'nav.screener', key: '4', icon: ListFilter },
  { to: '/terminal/alerts', label: 'nav.alerts', key: '3', icon: Bell, primary: true },
  { to: '/terminal/pipeline', label: 'nav.pipeline', key: '5', icon: Workflow, primary: true },
  { to: '/terminal/pricing', label: 'nav.pricing', key: '6', icon: Gem },
  { to: '/blog', label: 'nav.blog', key: '7', icon: BookOpen },
]
// About and Contact sit in the footer on desktop (the header was crowded); the mobile drawer keeps them.
const drawerLinks = [
  ...navLinks,
  { to: '/about', label: 'nav.about', key: '', icon: Info },
  { to: '/contact', label: 'nav.contact', key: '', icon: Mail },
]

const primaryLinks = computed(() => navLinks.filter(link => link.primary))

// A stock page belongs to Market; every other section has its own path.
function isActive(to: string) {
  if (to === '/terminal') return route.path === to || route.path.startsWith('/terminal/stock/')
  return route.path === to || route.path.startsWith(to + '/')
}
</script>

<style scoped>
.safe-area-bottom {
  padding-bottom: max(0.625rem, env(safe-area-inset-bottom, 0px));
}
</style>
