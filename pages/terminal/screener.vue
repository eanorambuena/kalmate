<script setup lang="ts">
import { canonicalUrl } from '../../utils/seo'
import { useCurrency } from '~/composables/useCurrency'
import { fmtNumber, fmtCompactAmount, fmtCurrencyCode, intlLocale } from '~/utils/format'
import { toMajorCurrency } from '~/utils/currencyMinorUnits'
import { Search, SlidersHorizontal, X } from '@lucide/vue'
const { formatChange } = useCurrency()
const { t, locale } = useI18n()
const route = useRoute()
const router = useRouter()

const canonical = canonicalUrl('/terminal/screener')
definePageMeta({ bleed: true })
usePageSeo('screener', { canonical })

interface QuoteItem {
  symbol: string
  shortName?: string
  regularMarketPrice?: number | null
  regularMarketChange?: number | null
  regularMarketChangePercent?: number | null
  regularMarketVolume?: number | null
  marketCap?: number | null
  currency?: string
}

/** Screen state. Only these five fields are sent to the API and mirrored in the URL. */
interface ScreenState {
  q: string
  min: string
  max: string
  sortBy: string
  dir: string
}

type SortKey = 'regularMarketChangePercent' | 'regularMarketChange' | 'regularMarketPrice' | 'marketCap' | 'regularMarketVolume'

const DEFAULTS: ScreenState = { q: 'technology stocks', min: '', max: '', sortBy: 'regularMarketChange', dir: 'desc' }
const SORT_KEYS: SortKey[] = ['regularMarketChangePercent', 'regularMarketChange', 'regularMarketPrice', 'marketCap', 'regularMarketVolume']
const NUMBER_RE = /^\d+(\.\d+)?$/
const DEBOUNCE_MS = 400

const PRESETS = [
  { id: 'largeCaps', q: 'large cap stocks', sortBy: 'marketCap', dir: 'desc' },
  { id: 'mostTraded', q: 'stock market', sortBy: 'regularMarketVolume', dir: 'desc' },
  { id: 'gainers', q: 'stock market', sortBy: 'regularMarketChangePercent', dir: 'desc' },
  { id: 'losers', q: 'stock market', sortBy: 'regularMarketChangePercent', dir: 'asc' },
  { id: 'tech', q: 'technology stocks', sortBy: 'marketCap', dir: 'desc' },
  { id: 'dividend', q: 'high dividend yield stocks', sortBy: 'marketCap', dir: 'desc' },
] as const

const COLUMNS: { key: SortKey | null; label: string; align: 'left' | 'right' }[] = [
  { key: null, label: 'table.symbol', align: 'left' },
  { key: null, label: 'table.name', align: 'left' },
  { key: 'regularMarketPrice', label: 'table.price', align: 'right' },
  { key: 'regularMarketChange', label: 'table.change', align: 'right' },
  { key: 'regularMarketChangePercent', label: 'table.changePct', align: 'right' },
  { key: 'regularMarketVolume', label: 'table.volume', align: 'right' },
  { key: 'marketCap', label: 'table.mktCap', align: 'right' },
]

/** One-line plain-language hint under the less obvious column headers. */
const HINTS: Record<string, string> = {
  'table.change': 'screener.hint.change',
  'table.changePct': 'screener.hint.changePct',
  'table.volume': 'screener.hint.volume',
  'table.mktCap': 'screener.hint.mktCap',
}

// ---- URL <-> state -------------------------------------------------------

/** Number inputs bound with v-model hold numbers, so accept both numbers and strings. */
function pick(v: unknown): string {
  if (Array.isArray(v)) return pick(v[0])
  return typeof v === 'string' || typeof v === 'number' ? String(v) : ''
}

/** Trims and bounds the search text for the URL and the request. The live input is never rewritten. */
function normalizeQ(raw: string): string {
  return raw.slice(0, 100).trim()
}

/** A price bound is kept only when it is a plain non-negative number. */
function cleanBound(v: unknown): string {
  const s = pick(v)
  return NUMBER_RE.test(s) ? s : ''
}

/**
 * Reads the URL, dropping anything that is not a valid value so a hand-edited link cannot break the page.
 * An absent q means the default search; an empty q (`?q=`) means the user cleared it on purpose.
 */
function stateFromQuery(query: Record<string, unknown>): ScreenState {
  const sortBy = pick(query.sort)
  const dir = pick(query.dir)
  return {
    q: query.q === undefined ? DEFAULTS.q : normalizeQ(pick(query.q)),
    min: cleanBound(query.min),
    max: cleanBound(query.max),
    sortBy: (SORT_KEYS as string[]).includes(sortBy) ? sortBy : DEFAULTS.sortBy,
    dir: dir === 'asc' || dir === 'desc' ? dir : DEFAULTS.dir,
  }
}

/** Only non-default values go into the URL, so the default screen is a clean /terminal/screener link. */
function queryFromState(s: ScreenState): Record<string, string> {
  const out: Record<string, string> = {}
  if (s.q !== DEFAULTS.q) out.q = s.q
  if (s.min) out.min = s.min
  if (s.max) out.max = s.max
  if (s.sortBy !== DEFAULTS.sortBy) out.sort = s.sortBy
  if (s.dir !== DEFAULTS.dir) out.dir = s.dir
  return out
}

function keyOf(s: ScreenState): string {
  return JSON.stringify([s.q, s.min, s.max, s.sortBy, s.dir])
}

function isReversed(s: Pick<ScreenState, 'min' | 'max'>): boolean {
  return !!s.min && !!s.max && Number(s.min) > Number(s.max)
}

/**
 * The state that may reach the results. A reversed price range never does: the last valid bounds
 * (`prev`) stay in force, while sort and search still apply, until the range is fixed.
 */
function effectiveState(f: ScreenState, prev: ScreenState): ScreenState {
  if (!isReversed(f)) return { ...f }
  return { ...f, min: prev.min, max: prev.max }
}

const initialForm = stateFromQuery(route.query as Record<string, unknown>)
const form = reactive<ScreenState>({ ...initialForm })
/** The state the current results belong to. */
const applied = reactive<ScreenState>(effectiveState(initialForm, { ...initialForm, min: '', max: '' }))
let lastKey = keyOf(applied)

const results = ref<QuoteItem[]>([])
const loading = ref(false)
const failed = ref(false)
let controller: AbortController | null = null

const rangeError = computed(() => (isReversed(form) ? t('screener.rangeError') : ''))

const partialCount = computed(() =>
  results.value.filter(r => r.regularMarketPrice == null || r.regularMarketChangePercent == null).length,
)

const activeChips = computed(() => {
  const chips: { id: 'q' | 'min' | 'max' | 'sort'; label: string }[] = []
  if (applied.q && applied.q !== DEFAULTS.q) chips.push({ id: 'q', label: t('screener.chip.query', { value: applied.q }) })
  if (applied.min) chips.push({ id: 'min', label: t('screener.chip.min', { value: applied.min }) })
  if (applied.max) chips.push({ id: 'max', label: t('screener.chip.max', { value: applied.max }) })
  if (applied.sortBy !== DEFAULTS.sortBy || applied.dir !== DEFAULTS.dir) {
    chips.push({ id: 'sort', label: t('screener.chip.sort', { value: `${t(`screener.opt.${sortOptId(applied.sortBy)}`)} (${t(`screener.${applied.dir === 'asc' ? 'asc' : 'desc'}`)})` }) })
  }
  return chips
})

function sortOptId(key: string): string {
  return ({
    regularMarketChangePercent: 'changePct',
    regularMarketChange: 'change',
    regularMarketPrice: 'price',
    marketCap: 'mktCap',
    regularMarketVolume: 'volume',
  } as Record<string, string>)[key] ?? 'change'
}

function activePreset(p: typeof PRESETS[number]) {
  return applied.q === p.q && applied.sortBy === p.sortBy && applied.dir === p.dir && !applied.min && !applied.max
}

// ---- fetching ------------------------------------------------------------

/** Aborts any in-flight request, so only the latest filter set can fill the table. */
async function load(s: ScreenState) {
  controller?.abort()
  const c = new AbortController()
  controller = c
  loading.value = true
  failed.value = false
  // An empty search omits q, so the API applies its own default universe.
  const params = new URLSearchParams({ sortBy: s.sortBy, sortDir: s.dir })
  if (s.q) params.set('q', s.q)
  if (s.min) params.set('minPrice', s.min)
  if (s.max) params.set('maxPrice', s.max)
  try {
    const data = await $fetch<QuoteItem[]>(`/api/screener?${params}`, { signal: c.signal })
    if (c.signal.aborted) return
    results.value = Array.isArray(data) ? data : []
  } catch {
    if (c.signal.aborted) return
    results.value = []
    failed.value = true
  } finally {
    if (controller === c) {
      controller = null
      loading.value = false
    }
  }
}

let debounceTimer: ReturnType<typeof setTimeout> | undefined

/**
 * Applies the form: updates the URL and fetches, unless the effective screen did not change.
 * The live form is never rewritten here, so whitespace and an empty search stay as typed.
 */
function commit() {
  clearTimeout(debounceTimer)
  const next = effectiveState({
    q: normalizeQ(form.q),
    min: cleanBound(form.min),
    max: cleanBound(form.max),
    sortBy: form.sortBy,
    dir: form.dir,
  }, applied)
  const key = keyOf(next)
  if (key === lastKey) return
  lastKey = key
  Object.assign(applied, next)
  router.replace({ query: queryFromState(next) })
  load(next)
}

function scheduleCommit() {
  clearTimeout(debounceTimer)
  debounceTimer = setTimeout(commit, DEBOUNCE_MS)
}

function setAndCommit(patch: Partial<ScreenState>) {
  Object.assign(form, patch)
  commit()
}

function applyPreset(p: typeof PRESETS[number]) {
  setAndCommit({ q: p.q, min: '', max: '', sortBy: p.sortBy, dir: p.dir })
}

function resetFilters() {
  setAndCommit({ ...DEFAULTS })
}

function removeChip(id: 'q' | 'min' | 'max' | 'sort') {
  if (id === 'q') setAndCommit({ q: DEFAULTS.q })
  else if (id === 'min') setAndCommit({ min: '' })
  else if (id === 'max') setAndCommit({ max: '' })
  else setAndCommit({ sortBy: DEFAULTS.sortBy, dir: DEFAULTS.dir })
}

function toggleSort(key: SortKey) {
  if (form.sortBy === key) setAndCommit({ dir: form.dir === 'desc' ? 'asc' : 'desc' })
  else setAndCommit({ sortBy: key, dir: 'desc' })
}

function ariaSort(key: SortKey | null): 'ascending' | 'descending' | 'none' | undefined {
  if (!key) return undefined
  if (applied.sortBy !== key) return 'none'
  return applied.dir === 'asc' ? 'ascending' : 'descending'
}

function sortIndicator(key: SortKey | null): string {
  if (!key || applied.sortBy !== key) return ''
  return applied.dir === 'asc' ? '▲' : '▼'
}

// Field edits are debounced so one burst of changes is one request; Enter, SCREEN, presets, chips and header clicks apply at once.
watch(() => [form.q, form.min, form.max, form.sortBy, form.dir], scheduleCommit)

// Back and forward navigation: follow the URL when it changes from outside this page.
watch(() => route.fullPath, () => {
  if (route.path !== '/terminal/screener') return
  const s = stateFromQuery(route.query as Record<string, unknown>)
  // The URL written by commit() matches lastKey: leave the live form alone so typed spaces survive.
  if (keyOf(s) === lastKey) return
  Object.assign(form, s)
  const next = effectiveState(s, applied)
  if (keyOf(next) === lastKey) return
  lastKey = keyOf(next)
  Object.assign(applied, next)
  load(next)
})

// A URL with a reversed price range is not fetched until the range is fixed.
onMounted(() => {
  if (!isReversed(form)) load(applied)
})
onBeforeUnmount(() => {
  clearTimeout(debounceTimer)
  controller?.abort()
})

// ---- formatting ----------------------------------------------------------

/** The day's change in the row's own currency and its decimals (CLP: none). */
function changeText(item: QuoteItem): string {
  const v = item.regularMarketChange
  if (v == null || !Number.isFinite(v)) return '—'
  const major = toMajorCurrency(item.currency, v)
  return formatChange(major.value, major.currency)
}

/** Each row is shown in its own currency code, with no conversion. Missing or invalid codes show the plain number. */
function priceText(item: QuoteItem): string {
  const v = item.regularMarketPrice
  if (v == null || !Number.isFinite(v)) return '—'
  const major = toMajorCurrency(item.currency, v)
  if (major.currency === 'USD' || major.currency === 'CLP') {
    return fmtCurrencyCode(major.value, locale.value, major.currency)
  }
  const code = major.currency?.toUpperCase()
  if (code && /^[A-Z]{3}$/.test(code)) {
    try {
      return new Intl.NumberFormat(intlLocale(locale.value), { style: 'currency', currency: code, currencyDisplay: 'code' })
        .format(major.value)
    } catch {
      // Unknown to Intl: fall through to the plain number.
    }
  }
  return fmtNumber(major.value, locale.value, 2)
}

const resultCountText = computed(() => (loading.value || failed.value
  ? ''
  : t('screener.count', {
      count: results.value.length,
      by: t(`screener.opt.${sortOptId(applied.sortBy)}`).toLocaleLowerCase(locale.value),
      order: t(applied.dir === 'asc' ? 'screener.asc' : 'screener.desc').toLocaleLowerCase(locale.value),
    })))

/** Phones hide the price range and order until asked, so the results start near the top. */
const showFilters = ref(Boolean(initialForm.min || initialForm.max))
/** Columns a phone has no room for; its rows fold name and change under the symbol and the price. */
const wideOnly = (label: string) => (label === 'table.symbol' || label === 'table.price' ? '' : 'hidden md:table-cell')
</script>

<template>
  <div class="flex min-h-[calc(100dvh-8.25rem)] flex-col xl:min-h-[calc(100dvh-4.5rem)]">
    <div class="mx-auto w-full max-w-[90rem] px-5 pb-3 pt-1 xl:px-12 xl:pt-4">
      <h1 class="text-[1.75rem] font-extrabold leading-tight tracking-[-0.02em] text-ink md:text-[2.5rem]">{{ $t('nav.screener') }}</h1>
      <p class="mt-1 hidden max-w-[70ch] text-base text-soft md:block">{{ $t('screener.intro') }}</p>

      <form class="mt-2 md:mt-4" role="search" :aria-label="$t('screener.filtersAria')" @submit.prevent="commit">
        <div class="md:flex md:items-end md:gap-3">
          <div class="relative md:w-80">
            <label for="scr-query" class="sr-only md:not-sr-only md:mb-1 md:block md:text-[0.9375rem] md:text-soft">{{ $t('screener.search') }}</label>
            <Search class="pointer-events-none absolute bottom-3 left-3.5 h-5 w-5 text-mute" aria-hidden="true" />
            <input id="scr-query" v-model="form.q" type="text" enterkeyhint="search" :placeholder="$t('screener.placeholder')" class="field bg-panel pl-11">
          </div>
          <div id="scr-filters" class="mt-3 grid-cols-2 gap-3 md:mt-0 md:flex md:items-end" :class="showFilters ? 'grid' : 'hidden'">
            <div class="md:w-28">
              <label for="scr-min" class="mb-1 block text-[0.9375rem] text-soft">{{ $t('screener.minPrice') }}</label>
              <input id="scr-min" v-model="form.min" type="number" inputmode="decimal" min="0" step="0.01" placeholder="0" :aria-invalid="rangeError ? 'true' : 'false'" :aria-describedby="rangeError ? 'scr-range-error' : undefined" class="field bg-panel">
            </div>
            <div class="md:w-28">
              <label for="scr-max" class="mb-1 block text-[0.9375rem] text-soft">{{ $t('screener.maxPrice') }}</label>
              <input id="scr-max" v-model="form.max" type="number" inputmode="decimal" min="0" step="0.01" placeholder="9999" :aria-invalid="rangeError ? 'true' : 'false'" :aria-describedby="rangeError ? 'scr-range-error' : undefined" class="field bg-panel">
            </div>
            <div class="md:w-40">
              <label for="scr-sort" class="mb-1 block text-[0.9375rem] text-soft">{{ $t('screener.sortBy') }}</label>
              <select id="scr-sort" v-model="form.sortBy" class="field bg-panel">
                <option v-for="key in SORT_KEYS" :key="key" :value="key">{{ $t(`screener.opt.${sortOptId(key)}`) }}</option>
              </select>
            </div>
            <div class="md:w-48">
              <label for="scr-dir" class="mb-1 block text-[0.9375rem] text-soft">{{ $t('screener.order') }}</label>
              <select id="scr-dir" v-model="form.dir" class="field bg-panel">
                <option value="desc">{{ $t('screener.desc') }}</option>
                <option value="asc">{{ $t('screener.asc') }}</option>
              </select>
            </div>
            <button type="submit" class="btn-primary min-h-[2.75rem]">{{ $t('screener.run') }}</button>
            <button type="button" class="min-h-[2.75rem] rounded-xl px-2 text-[0.9375rem] font-semibold text-soft hover:text-ink" @click="resetFilters">{{ $t('screener.reset') }}</button>
          </div>
        </div>
        <p v-if="rangeError" id="scr-range-error" class="mt-2 text-base font-semibold text-down" role="alert">{{ rangeError }}</p>
      </form>

      <div class="mt-3 grid grid-cols-3 gap-2 md:mt-4 md:flex md:flex-wrap" role="group" :aria-label="$t('screener.presetsAria')">
        <button
          v-for="p in PRESETS"
          :key="p.id"
          type="button"
          class="min-h-[2.75rem] rounded-xl border px-1.5 text-sm font-bold leading-tight transition-colors md:px-4 md:text-[0.9375rem]"
          :class="activePreset(p) ? 'border-primary bg-primary text-onprimary' : 'border-line bg-panel text-ink hover:border-mute'"
          :aria-pressed="activePreset(p) ? 'true' : 'false'"
          :title="$t(`screener.presetHint.${p.id}`)"
          @click="applyPreset(p)"
        >
          {{ $t(`screener.presets.${p.id}`) }}
        </button>
      </div>

      <ul v-if="activeChips.length" class="mt-3 flex flex-wrap gap-2" :aria-label="$t('screener.activeFilters')">
        <li v-for="c in activeChips" :key="c.id">
          <button type="button" class="flex min-h-[2.25rem] items-center gap-1.5 rounded-lg bg-raised pl-3 pr-2 text-sm text-ink hover:bg-line" :aria-label="$t('screener.chip.remove', { label: c.label })" @click="removeChip(c.id)">
            {{ c.label }}<X class="h-4 w-4 text-mute" aria-hidden="true" />
          </button>
        </li>
      </ul>

      <div class="mt-2 flex min-h-[2.75rem] items-center justify-between gap-3 md:mt-3">
        <p class="text-[0.9375rem] leading-snug text-soft" role="status" aria-live="polite">{{ loading ? $t('common.loading') : resultCountText }}</p>
        <button type="button" class="flex min-h-[2.75rem] flex-none items-center gap-2 text-base font-bold text-accent md:hidden" :aria-expanded="showFilters" aria-controls="scr-filters" data-testid="screener-filters-toggle" @click="showFilters = !showFilters">
          <SlidersHorizontal class="h-5 w-5" aria-hidden="true" />{{ $t('screener.filters') }}
        </button>
      </div>
    </div>

    <div class="flex-1 rounded-t-[1.75rem] bg-panel px-5 pb-10 pt-2 xl:px-12 xl:pt-4">
      <div class="mx-auto max-w-[84rem]">
        <div v-if="failed" class="py-10 text-base text-soft" role="alert">
          <p>{{ $t('screener.error') }}</p>
          <button type="button" class="btn-line mt-3" @click="load(applied)">{{ $t('screener.retry') }}</button>
        </div>

        <div v-else-if="loading && !results.length" role="status" aria-busy="true" :aria-label="$t('screener.loading')">
          <div v-for="i in 8" :key="i" class="flex h-[3.5rem] items-center justify-between gap-6 border-b border-line"><div class="skeleton h-5 w-32" /><div class="skeleton h-5 w-24" /></div>
        </div>

        <!-- Nothing is fetched until the price range is valid. -->
        <p v-else-if="rangeError && !results.length" class="py-10 text-base text-soft">{{ $t('screener.rangeHint') }}</p>

        <div v-else-if="!results.length" class="py-10 text-base text-soft">
          <p class="text-xl font-extrabold text-ink">{{ $t('screener.empty') }}</p>
          <p class="mt-1">{{ $t('screener.emptyHint') }}</p>
          <button type="button" class="btn-line mt-4" @click="resetFilters">{{ $t('screener.reset') }}</button>
        </div>

        <template v-else>
          <p v-if="partialCount" class="border-b border-line py-2 text-[0.9375rem] text-warn" role="note">{{ $t('screener.partial', { count: partialCount }) }}</p>
          <table class="w-full text-ink transition-opacity" :class="loading ? 'opacity-60' : ''" :aria-busy="loading ? 'true' : 'false'">
            <caption class="sr-only">{{ $t('screener.tableCaption') }}</caption>
            <thead class="sr-only md:not-sr-only">
              <tr class="text-sm text-mute">
                <th v-for="col in COLUMNS" :key="col.label" scope="col" class="pb-2 pr-4 align-bottom font-medium last:pr-0" :class="[col.align === 'right' ? 'text-right' : 'text-left', wideOnly(col.label)]" :aria-sort="ariaSort(col.key)">
                  <button v-if="col.key" type="button" class="inline-flex min-h-[1.75rem] items-center gap-1 rounded font-bold hover:text-ink" :class="[col.align === 'right' ? 'flex-row-reverse' : '', applied.sortBy === col.key ? 'text-ink' : '']" @click="toggleSort(col.key)">
                    {{ $t(col.label) }}<span aria-hidden="true" class="text-xs">{{ sortIndicator(col.key) }}</span>
                  </button>
                  <template v-else>{{ $t(col.label) }}</template>
                  <span v-if="HINTS[col.label]" class="block text-[0.8125rem] font-normal">{{ $t(HINTS[col.label]!) }}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="item in results" :key="item.symbol" class="group relative h-[3.5rem] border-b border-line last:border-b-0 hover:bg-raised/60 md:border-b-0 md:border-t">
                <td class="min-w-0 py-1.5 pr-4">
                  <NuxtLink :to="`/terminal/stock/${item.symbol}`" class="text-[1.0625rem] font-bold after:absolute after:inset-0 after:content-[''] group-hover:underline">{{ item.symbol }}</NuxtLink>
                  <span class="block max-w-[11rem] truncate text-[0.875rem] leading-tight text-mute md:hidden">{{ item.shortName ?? '' }}</span>
                </td>
                <td class="hidden max-w-[16rem] truncate pr-4 text-[0.9375rem] text-soft md:table-cell">{{ item.shortName ?? '—' }}</td>
                <td class="whitespace-nowrap py-1.5 text-right tabular-nums md:pr-4">
                  <span class="text-[1.0625rem] font-semibold">{{ priceText(item) }}</span>
                  <span class="block text-[0.875rem] leading-tight md:hidden"><span class="mr-2 text-mute">{{ changeText(item) }}</span><ChangeText :value="item.regularMarketChangePercent" /></span>
                </td>
                <td class="hidden whitespace-nowrap pr-4 text-right text-[0.9375rem] tabular-nums text-soft md:table-cell">{{ changeText(item) }}</td>
                <td class="hidden pr-4 text-right text-[0.9375rem] md:table-cell"><ChangeText :value="item.regularMarketChangePercent" /></td>
                <td class="hidden whitespace-nowrap pr-4 text-right text-[0.9375rem] tabular-nums text-soft md:table-cell">{{ item.regularMarketVolume != null ? fmtNumber(item.regularMarketVolume, locale) : '—' }}</td>
                <td class="hidden whitespace-nowrap text-right text-[0.9375rem] tabular-nums text-soft md:table-cell">{{ item.marketCap ? fmtCompactAmount(item.marketCap, locale, item.currency, 1) : '—' }}</td>
              </tr>
            </tbody>
          </table>
        </template>
      </div>
    </div>
  </div>
</template>
