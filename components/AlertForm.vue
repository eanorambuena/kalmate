<script setup lang="ts">
const { t, locale } = useI18n()
import { fmtPrice } from '~/utils/format'
import { inferCurrency } from '~/utils/yahoo'
import type { AlertCondition } from '../utils/types'
import { useToast } from '../composables/useToast'

const { add: addToast } = useToast()

const props = defineProps<{ refreshKey?: number }>()

const alerts = ref<AlertCondition[]>([])
const symbol = ref('')
const type = ref<'above' | 'below'>('above')
const targetPrice = ref('')
const currentPrice = ref<number | null>(null)
const currentCurrency = ref<string | null>(null)
const loadingPrice = ref(false)
const deletingId = ref<string | null>(null)
const searchResults = ref<any[]>([])
const searching = ref(false)
const showSearch = ref(false)
const loading = ref(true)
let searchTimer: ReturnType<typeof setTimeout>

async function fetchCurrentPrice() {
  if (!symbol.value) {
    currentPrice.value = null
    return
  }
  loadingPrice.value = true
  try {
    const data = await $fetch('/api/quote', { query: { symbol: symbol.value } })
    const q = data as { regularMarketPrice: number; currency?: string | null }
    currentPrice.value = q.regularMarketPrice
    currentCurrency.value = q.currency || inferCurrency(symbol.value) || 'USD'
    if (!targetPrice.value) {
      targetPrice.value = typeof q.regularMarketPrice === 'number' ? String(q.regularMarketPrice.toFixed(2)) : ''
    }
  } catch (e) {
    console.error(e)
    currentPrice.value = null
  } finally {
    loadingPrice.value = false
  }
}

let priceTimer: ReturnType<typeof setTimeout>
watch(symbol, () => {
  clearTimeout(priceTimer)
  clearTimeout(searchTimer)
  if (!symbol.value) { currentPrice.value = null; searchResults.value = []; showSearch.value = false; return }
  priceTimer = setTimeout(fetchCurrentPrice, 500)
  searching.value = true
  searchTimer = setTimeout(async () => {
    try {
      const data = await $fetch(`/api/search?q=${encodeURIComponent(symbol.value)}`)
      searchResults.value = (data as any[]).slice(0, 8)
      showSearch.value = true
    } catch (e) {
      console.error(e)
      searchResults.value = []
      showSearch.value = true
    } finally {
      searching.value = false
    }
  }, 300)
})

function selectSearchResult(sym: string) {
  symbol.value = sym
  searchResults.value = []
  showSearch.value = false
}

async function fetchAlerts() {
  try {
    const data = await $fetch('/api/alerts')
    alerts.value = data as AlertCondition[]
  } catch { /* ignore */ }
  finally { loading.value = false }
}

const engineError = useEngineError()
/** Server error for a toast: translated by code when the route sent one, else its message, else the generic text. */
function failText(e: any, fallback: string): string {
  const body = e?.data
  return engineError({ errorCode: body?.data?.code ?? body?.code, errorParams: body?.data?.params ?? body?.params, error: body?.statusMessage }) || fallback
}

async function addAlert() {
  if (!symbol.value || !targetPrice.value) {
    addToast(t('alerts.fill'), 'error')
    return
  }
  try {
    await $fetch('/api/alerts', {
      method: 'POST',
      body: {
        symbol: symbol.value.toUpperCase(),
        type: type.value,
        targetPrice: Number(targetPrice.value),
      },
    })
    symbol.value = ''
    targetPrice.value = ''
    await fetchAlerts()
    addToast(t('alerts.created'), 'success')
  } catch (e: any) {
    addToast(failText(e, t('alerts.createFail')), 'error')
    console.error(e)
  }
}

function confirmDelete(id: string) {
  deletingId.value = id
}

function cancelDelete() {
  deletingId.value = null
}

async function deleteAlert(id: string) {
  try {
    await $fetch(`/api/alerts/${id}`, { method: 'DELETE' })
    deletingId.value = null
    await fetchAlerts()
    addToast(t('alerts.deleted'), 'success')
  } catch (e: any) {
    addToast(failText(e, t('common.deleteFail')), 'error')
    console.error(e)
  }
}

async function rearmAlert(id: string) {
  try {
    await $fetch(`/api/alerts/${id}`, {
      method: 'PATCH',
      body: { triggered: false },
    })
    await fetchAlerts()
    addToast(t('alerts.rearmed'), 'success')
  } catch (e: any) {
    addToast(failText(e, t('alerts.rearmFail')), 'error')
    console.error(e)
  }
}

onMounted(fetchAlerts)

watch(() => props.refreshKey, () => {
  if (loading.value) return
  fetchAlerts()
})
</script>

<template>
  <div>
    <div class="bg-[#111] border border-[#2a2a2a] rounded-xl p-4 mb-4 card-hover">
      <h2 class="text-xs text-[#ccc] mb-3 tracking-wider font-sans" id="create-alert-label">{{ $t('alerts.create') }}</h2>
      <div class="flex flex-wrap gap-2 items-center" role="form" aria-labelledby="create-alert-label">
        <div class="relative">
          <label for="alert-symbol" class="sr-only">{{ $t('table.symbol') }}</label>
          <input
            id="alert-symbol"
            v-model="symbol"
            :placeholder="$t('table.symbol')"
            class="bg-[#1a1a1a] border border-[#2a2a2a] rounded-lg px-3 py-1.5 text-sm w-24 text-white uppercase placeholder-[#555] focus:border-[#2979ff] focus:outline-none transition-colors font-sans"
          />
          <div class="mt-1">
            <div v-if="loadingPrice" class="text-[#999] text-[10px] animate-pulse">{{ $t('alerts.loadingPrice') }}</div>
            <div v-else-if="currentPrice" class="text-[#00c853] text-[10px] font-mono">{{ fmtPrice(currentPrice, locale, currentCurrency) }}</div>
          </div>
          <div
            v-if="showSearch && symbol.length > 0"
            class="absolute top-full left-0 mt-8 bg-[#1a1a1a] border border-[#2a2a2a] rounded-lg shadow-xl z-50 min-w-[240px] overflow-hidden"
          >
            <div v-if="searching" class="text-center text-[#ccc] py-2 text-xs">{{ $t('search.searching') }}</div>
            <button
              v-for="r in searchResults"
              :key="r.symbol"
              type="button"
              class="w-full text-left px-3 py-2 hover:bg-[#2a2a2a] border-b border-[#222] last:border-0 transition-colors"
              @mousedown="selectSearchResult(r.symbol)"
            >
              <span class="text-[#00c853] font-mono text-sm">{{ r.symbol }}</span>
              <span class="text-[#ccc] text-xs ml-2 font-sans">{{ r.exchange }}</span>
              <div v-if="r.shortname || r.longname" class="text-[#bbb] text-xs truncate font-sans">{{ r.shortname || r.longname }}</div>
            </button>
          </div>
        </div>
        <label for="alert-type" class="sr-only">{{ $t('alerts.condition') }}</label>
        <select
          id="alert-type"
          v-model="type"
          class="bg-[#1a1a1a] border border-[#2a2a2a] rounded-lg px-3 py-1.5 text-sm text-white focus:border-[#2979ff] focus:outline-none transition-colors font-sans"
        >
          <option value="above">{{ $t('alerts.above') }}</option>
          <option value="below">{{ $t('alerts.below') }}</option>
        </select>
        <label for="alert-target" class="sr-only">{{ $t('alerts.target') }}</label>
        <input
          id="alert-target"
          v-model="targetPrice"
          inputmode="decimal"
          min="0"
          :placeholder="$t('alerts.target')"
          type="number"
          step="0.01"
          class="bg-[#1a1a1a] border border-[#2a2a2a] rounded-lg px-3 py-1.5 text-sm w-24 text-white placeholder-[#555] focus:border-[#2979ff] focus:outline-none transition-colors font-sans"
        />
        <button
          class="bg-[#ffd600] text-black px-4 py-1.5 rounded-lg text-sm font-bold hover:bg-[#ffe040] hover:shadow-lg hover:shadow-[#ffd600]/20 active:scale-95 transition-all duration-200 font-sans"
          @click="addAlert"
        >
          {{ $t('alerts.createBtn') }}
        </button>
      </div>
    </div>

    <div class="space-y-2">
      <div v-if="loading" class="space-y-2">
        <div v-for="i in 3" :key="i" class="bg-[#111] border border-[#2a2a2a] rounded-xl p-4">
          <div class="flex items-center gap-3">
            <div class="skeleton h-4 w-16" />
            <div class="skeleton h-4 w-24" />
            <div class="skeleton h-4 w-16 ml-auto" />
          </div>
        </div>
      </div>
      <div v-else-if="alerts.length === 0" class="text-center text-[#888] py-12 text-sm bg-[#111] border border-[#2a2a2a] rounded-xl">
        {{ $t('alerts.empty') }}
      </div>
      <div
        v-for="a in alerts"
        :key="a.id"
        class="bg-[#111] border rounded-xl p-4 flex items-center justify-between transition-all duration-200 card-hover"
        :class="a.triggered ? 'border-[#ffd600]' : 'border-[#2a2a2a]'"
      >
        <div class="flex items-center gap-3">
          <span class="text-[#00c853] font-mono font-bold">{{ a.symbol }}</span>
          <span
            class="text-sm font-mono font-medium"
            :class="a.type === 'above' ? 'text-[#00c853]' : 'text-[#ff1744]'"
          >
            {{ a.type === 'above' ? '>' : '<' }} {{ fmtPrice(a.targetPrice, locale, inferCurrency(a.symbol) ?? 'USD') }}
          </span>
          <span
            v-if="a.triggered"
            class="text-[#ffd600] text-[10px] font-bold animate-pulse px-2 py-0.5 rounded-full bg-[#ffd600]/10 font-sans"
          >{{ $t('alerts.triggered') }}</span>
        </div>
        <div class="flex gap-1">
          <div v-if="a.triggered" class="flex gap-1">
            <button
              class="text-[#2979ff] font-bold text-xs px-2 py-1 rounded hover:bg-[#2979ff]/10 transition-colors font-sans"
              @click="rearmAlert(a.id)"
              :title="$t('alerts.rearmTitle')"
            >{{ $t('alerts.rearm') }}</button>
            <button
              class="text-[#888] hover:text-[#ff1744] text-xs transition-colors px-1"
              type="button"
              @click="deleteAlert(a.id)"
              :title="$t('common.delete')"
              :aria-label="`${$t('common.delete')} ${a.symbol}`"
            >✕</button>
          </div>
          <template v-else>
            <button
              v-if="deletingId !== a.id"
              class="text-[#888] hover:text-[#ff1744] text-xs transition-colors px-1"
              @click="confirmDelete(a.id)"
              :title="$t('common.delete')"
            >✕</button>
            <span v-else class="flex gap-1 text-xs">
              <button class="text-[#ff1744] font-bold px-1.5 hover:text-[#ff5252] transition-colors font-sans" @click="deleteAlert(a.id)">{{ $t('common.del') }}</button>
              <button class="text-[#999] hover:text-[#ccc] px-1.5 transition-colors font-sans" :aria-label="$t('common.cancel')" @click="cancelDelete">&times;</button>
            </span>
          </template>
        </div>
      </div>
    </div>
  </div>
</template>
