<script setup lang="ts">
import { canonicalUrl } from '../../utils/seo'
import { useCurrency } from '~/composables/useCurrency'
import { fmtNumber, fmtCompactAmount, fmtCurrencyCode, intlLocale } from '~/utils/format'
import { toMajorCurrency } from '~/utils/currencyMinorUnits'
const { formatChange, formatChangePercent } = useCurrency()
const { t, locale } = useI18n()
const route = useRoute()
const router = useRouter()

const canonical = canonicalUrl('/terminal/screener')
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

function signClass(v: number | null | undefined): string {
  if (v == null || !Number.isFinite(v)) return 'text-[#ccc]'
  return v >= 0 ? 'text-[#00c853]' : 'text-[#ff1744]'
}

function openStock(symbol: string) {
  navigateTo(`/terminal/stock/${symbol}`)
}

const resultCountText = computed(() => (loading.value || failed.value ? '' : t('screener.count', { count: results.value.length })))
</script>

<template>
  <div class="font-sans">
    <h1 class="text-xs text-[#ccc] mb-1 tracking-wider font-normal">{{ $t('nav.screener') }}</h1>
    <p class="text-xs text-[#999] mb-3 max-w-2xl">{{ $t('screener.intro') }}</p>

    <!-- Presets -->
    <div class="flex flex-wrap gap-2 mb-4" role="group" :aria-label="$t('screener.presetsAria')">
      <button
        v-for="p in PRESETS"
        :key="p.id"
        type="button"
        class="px-2 py-1 rounded text-xs transition-colors font-sans focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#2979ff]"
        :class="activePreset(p) ? 'bg-[#2979ff] text-white' : 'bg-[#1a1a1a] text-[#bbb] hover:bg-[#333]'"
        :aria-pressed="activePreset(p) ? 'true' : 'false'"
        :title="$t(`screener.presetHint.${p.id}`)"
        @click="applyPreset(p)"
      >
        {{ $t(`screener.presets.${p.id}`) }}
      </button>
    </div>

    <!-- Filters -->
    <form
      class="bg-[#111] border border-[#333] rounded p-3 mb-3"
      role="search"
      :aria-label="$t('screener.filtersAria')"
      @submit.prevent="commit"
    >
      <div class="flex flex-wrap gap-3 items-end">
        <div class="w-full sm:w-auto">
          <label for="scr-query" class="text-[#ccc] text-[10px] mb-1 block">{{ $t('screener.search') }}</label>
          <input
            id="scr-query"
            v-model="form.q"
            type="text"
            :placeholder="$t('screener.placeholder')"
            class="bg-[#1a1a1a] border border-[#333] rounded px-2 py-1 text-sm w-full sm:w-48 text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#2979ff]"
          />
        </div>
        <div>
          <label for="scr-min" class="text-[#ccc] text-[10px] mb-1 block">{{ $t('screener.minPrice') }}</label>
          <input
            id="scr-min"
            v-model="form.min"
            type="number"
            inputmode="decimal"
            min="0"
            step="0.01"
            placeholder="0"
            :aria-invalid="rangeError ? 'true' : 'false'"
            :aria-describedby="rangeError ? 'scr-range-error' : undefined"
            class="bg-[#1a1a1a] border border-[#333] rounded px-2 py-1 text-sm w-24 text-white tabular-nums focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#2979ff]"
          />
        </div>
        <div>
          <label for="scr-max" class="text-[#ccc] text-[10px] mb-1 block">{{ $t('screener.maxPrice') }}</label>
          <input
            id="scr-max"
            v-model="form.max"
            type="number"
            inputmode="decimal"
            min="0"
            step="0.01"
            placeholder="9999"
            :aria-invalid="rangeError ? 'true' : 'false'"
            :aria-describedby="rangeError ? 'scr-range-error' : undefined"
            class="bg-[#1a1a1a] border border-[#333] rounded px-2 py-1 text-sm w-24 text-white tabular-nums focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#2979ff]"
          />
        </div>
        <div>
          <label for="scr-sort" class="text-[#ccc] text-[10px] mb-1 block">{{ $t('screener.sortBy') }}</label>
          <select
            id="scr-sort"
            v-model="form.sortBy"
            class="bg-[#1a1a1a] border border-[#333] rounded px-2 py-1 text-sm text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#2979ff]"
          >
            <option value="regularMarketChangePercent">{{ $t('screener.opt.changePct') }}</option>
            <option value="regularMarketChange">{{ $t('screener.opt.change') }}</option>
            <option value="regularMarketPrice">{{ $t('screener.opt.price') }}</option>
            <option value="marketCap">{{ $t('screener.opt.mktCap') }}</option>
            <option value="regularMarketVolume">{{ $t('screener.opt.volume') }}</option>
          </select>
        </div>
        <div>
          <label for="scr-dir" class="text-[#ccc] text-[10px] mb-1 block">{{ $t('screener.order') }}</label>
          <select
            id="scr-dir"
            v-model="form.dir"
            class="bg-[#1a1a1a] border border-[#333] rounded px-2 py-1 text-sm text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#2979ff]"
          >
            <option value="desc">{{ $t('screener.desc') }}</option>
            <option value="asc">{{ $t('screener.asc') }}</option>
          </select>
        </div>
        <div class="flex gap-2">
          <button
            type="submit"
            class="bg-[#2979ff] text-white px-3 py-1 rounded text-sm font-bold hover:bg-[#448aff] transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
          >
            {{ $t('screener.run') }}
          </button>
          <button
            type="button"
            class="bg-[#1a1a1a] text-[#ccc] px-3 py-1 rounded text-sm hover:bg-[#333] transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#2979ff]"
            @click="resetFilters"
          >
            {{ $t('screener.reset') }}
          </button>
        </div>
      </div>
      <p v-if="rangeError" id="scr-range-error" class="text-[#ff1744] text-xs mt-2" role="alert">{{ rangeError }}</p>
    </form>

    <!-- Active filter chips -->
    <ul v-if="activeChips.length" class="flex flex-wrap gap-2 mb-3" :aria-label="$t('screener.activeFilters')">
      <li v-for="c in activeChips" :key="c.id">
        <span class="inline-flex items-center gap-1 bg-[#1a1a1a] border border-[#333] rounded-full pl-2 pr-1 py-0.5 text-xs text-[#ccc]">
          {{ c.label }}
          <button
            type="button"
            class="w-5 h-5 rounded-full hover:bg-[#333] text-[#999] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#2979ff]"
            :aria-label="$t('screener.chip.remove', { label: c.label })"
            @click="removeChip(c.id)"
          >×</button>
        </span>
      </li>
    </ul>

    <p class="sr-only" role="status" aria-live="polite">{{ resultCountText }}</p>

    <!-- Results -->
    <div class="bg-[#111] border border-[#333] rounded overflow-hidden">
      <!-- Error -->
      <div v-if="failed" class="text-center py-8 px-4 text-xs text-[#ccc]" role="alert">
        <p class="mb-3">{{ $t('screener.error') }}</p>
        <button
          type="button"
          class="bg-[#1a1a1a] text-white px-3 py-1 rounded hover:bg-[#333] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#2979ff]"
          @click="load(applied)"
        >
          {{ $t('screener.retry') }}
        </button>
      </div>

      <!-- Loading skeleton (first load only) -->
      <div v-else-if="loading && !results.length" class="p-3 space-y-2" role="status" aria-busy="true" :aria-label="$t('screener.loading')">
        <div v-for="i in 6" :key="i" class="h-6 rounded bg-[#1a1a1a] animate-pulse" />
      </div>

      <!-- Waiting for a valid price range (nothing is fetched until then) -->
      <div v-else-if="rangeError && !results.length" class="text-center py-8 px-4 text-xs text-[#ccc]">
        <p>{{ $t('screener.rangeHint') }}</p>
      </div>

      <!-- Empty -->
      <div v-else-if="!results.length" class="text-center py-8 px-4 text-xs text-[#ccc]">
        <p>{{ $t('screener.empty') }}</p>
        <p class="text-[#999] mt-1">{{ $t('screener.emptyHint') }}</p>
        <button
          type="button"
          class="mt-3 bg-[#1a1a1a] text-white px-3 py-1 rounded hover:bg-[#333] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#2979ff]"
          @click="resetFilters"
        >
          {{ $t('screener.reset') }}
        </button>
      </div>

      <!-- Table -->
      <template v-else>
        <p v-if="partialCount" class="text-[#ffb300] text-xs px-3 py-2 border-b border-[#333]" role="note">
          {{ $t('screener.partial', { count: partialCount }) }}
        </p>
        <div
          class="overflow-auto max-h-[70vh] transition-opacity"
          :class="loading ? 'opacity-60' : ''"
          :aria-busy="loading ? 'true' : 'false'"
        >
          <table class="w-full text-sm min-w-[640px]">
            <caption class="sr-only">{{ $t('screener.tableCaption') }}</caption>
            <thead class="sticky top-0 z-10 bg-[#111]">
              <tr class="border-b border-[#333] text-[#ccc] text-xs">
                <th
                  v-for="col in COLUMNS"
                  :key="col.label"
                  scope="col"
                  class="px-3 py-2 font-normal whitespace-nowrap"
                  :class="[
                    col.align === 'right' ? 'text-right' : 'text-left',
                    col.label === 'table.symbol' ? 'sticky left-0 bg-[#111] z-20' : '',
                  ]"
                  :aria-sort="ariaSort(col.key)"
                >
                  <button
                    v-if="col.key"
                    type="button"
                    class="inline-flex items-center gap-1 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#2979ff] rounded"
                    :class="col.align === 'right' ? 'flex-row-reverse' : ''"
                    @click="toggleSort(col.key)"
                  >
                    {{ $t(col.label) }}
                    <span aria-hidden="true" class="text-[10px] w-2">{{ sortIndicator(col.key) }}</span>
                  </button>
                  <template v-else>{{ $t(col.label) }}</template>
                  <span v-if="HINTS[col.label]" class="block text-[10px] font-normal normal-case text-[#999]" :class="col.align === 'right' ? 'text-right' : ''">{{ $t(HINTS[col.label]!) }}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="item in results"
                :key="item.symbol"
                class="border-b border-[#1a1a1a] hover:bg-[#1a1a1a] cursor-pointer"
                @click="openStock(item.symbol)"
              >
                <td class="px-3 py-2 sticky left-0 bg-[#111] z-[5]">
                  <NuxtLink
                    :to="`/terminal/stock/${item.symbol}`"
                    class="text-[#00c853] font-mono font-bold hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#2979ff] rounded"
                    @click.stop
                  >
                    {{ item.symbol }}
                  </NuxtLink>
                </td>
                <td class="px-3 py-2 text-[#bbb] text-xs max-w-[200px] truncate">
                  {{ item.shortName ?? '—' }}
                </td>
                <td class="px-3 py-2 text-right font-mono tabular-nums whitespace-nowrap">
                  {{ priceText(item) }}
                </td>
                <td class="px-3 py-2 text-right font-mono tabular-nums whitespace-nowrap" :class="signClass(item.regularMarketChange)">
                  {{ changeText(item) }}
                </td>
                <td class="px-3 py-2 text-right font-mono tabular-nums whitespace-nowrap" :class="signClass(item.regularMarketChangePercent)">
                  {{ formatChangePercent(item.regularMarketChangePercent) }}
                </td>
                <td class="px-3 py-2 text-right font-mono tabular-nums whitespace-nowrap text-[#ccc]">
                  {{ item.regularMarketVolume != null ? fmtNumber(item.regularMarketVolume, locale) : '—' }}
                </td>
                <td class="px-3 py-2 text-right font-mono tabular-nums whitespace-nowrap text-[#ccc]">
                  {{ item.marketCap ? fmtCompactAmount(item.marketCap, locale, item.currency, 1) : '—' }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </template>
    </div>
  </div>
</template>
