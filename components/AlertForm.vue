<script setup lang="ts">
const { t, locale } = useI18n()
import { fmtPrice } from '~/utils/format'
import { localTrendFilter } from '~/utils/kalman'
import { SIZE } from '~/utils/mountain'
import { X } from '@lucide/vue'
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
const loading = ref(true)
const loadFailed = ref(false)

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
  if (!symbol.value) { currentPrice.value = null; return }
  priceTimer = setTimeout(fetchCurrentPrice, 500)
})

async function fetchAlerts() {
  try {
    const data = await $fetch('/api/alerts')
    alerts.value = data as AlertCondition[]
    loadFailed.value = false
  } catch { loadFailed.value = true }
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

// ---- How far each alert is from its level ----

const symbols = computed(() => [...new Set(alerts.value.map(a => a.symbol))])
const closes = useCloses(symbols)
const prices = ref<Record<string, number>>({})

/** Prices refresh with every check, so the distance shown is as fresh as the check itself. */
async function fetchPrices() {
  if (!symbols.value.length) return
  try {
    const data = await $fetch('/api/quote', { query: { symbols: symbols.value.join(',') } })
    prices.value = Object.fromEntries((Array.isArray(data) ? data : [data]).map((q: any) => [q.symbol, q.regularMarketPrice]))
  } catch { /* the list still shows each level */ }
}
watch(alerts, fetchPrices)

const money = (value: number, sym: string) => fmtPrice(value, locale.value, inferCurrency(sym) ?? 'USD')

const rows = computed(() => alerts.value.map((a) => {
  const price = prices.value[a.symbol]
  const history = closes.value[a.symbol]
  const known = typeof price === 'number'
  return {
    ...a,
    rule: t('alerts.rule', { condition: t(`alerts.${a.type}`).toLocaleLowerCase(locale.value), target: money(a.targetPrice, a.symbol) }),
    price: known ? money(price, a.symbol) : null,
    crossed: known && (a.type === 'above' ? price >= a.targetPrice : price <= a.targetPrice),
    gap: known ? money(Math.abs(a.targetPrice - price), a.symbol) : null,
    /** Distance to the level as a share of the price, to find the nearest. */
    share: known ? Math.abs(a.targetPrice / price - 1) : Infinity,
    prices: history,
    trend: history ? localTrendFilter(history).smoothed : null,
  }
}))
const nearest = computed(() => [...rows.value].filter(r => !r.triggered && r.prices).sort((a, b) => a.share - b.share)[0] ?? null)
</script>

<template>
  <div class="bg-earth">
    <div class="paper">
      <section class="mx-auto max-w-[90rem] px-5 pb-4 pt-1 xl:px-12 xl:pt-4">
        <h1 class="text-2xl font-extrabold tracking-[-0.02em] text-ink xl:text-[1.75rem]">{{ $t('alerts.title') }}</h1>
        <slot name="status" />
        <div v-if="nearest" class="mt-4 xl:mt-6" data-testid="alert-nearest">
          <p class="text-[0.9375rem] text-soft">{{ $t('alerts.nearest') }}</p>
          <p class="text-[1.75rem] font-extrabold leading-tight tracking-[-0.02em] text-ink sm:text-4xl xl:text-5xl">{{ nearest.symbol }} {{ nearest.rule }}</p>
          <p class="mt-1 text-base text-soft xl:text-lg">{{ nearest.crossed ? $t('alerts.nowCrossed', { price: nearest.price }) : $t('alerts.now', { price: nearest.price, gap: nearest.gap }) }}</p>
        </div>
      </section>
      <MountainChart v-if="nearest" class="h-52 sm:h-64 xl:h-80" :prices="nearest.prices!" :trend="nearest.trend!" :level="nearest.targetPrice" :label="$t('alerts.chartAria', { symbol: nearest.symbol, target: money(nearest.targetPrice, nearest.symbol) })" :ground="0.7" :top="0.14" :base="0.24">
        <template #default="{ mountain }">
          <span class="absolute left-5 -translate-y-full rounded-t-lg bg-up px-3 py-1 text-[0.9375rem] font-bold text-sky xl:left-12" :style="{ top: `${(mountain.levelY ?? 0) / SIZE * 100}%` }">{{ $t('alerts.yourLevel', { target: money(nearest.targetPrice, nearest.symbol) }) }}</span>
        </template>
      </MountainChart>
    </div>

    <div class="relative rounded-t-[1.75rem] bg-panel px-5 pb-12 pt-6 xl:px-12 xl:pb-16 xl:pt-8" :class="nearest ? '-mt-6' : 'min-h-[60dvh]'">
      <div class="mx-auto grid max-w-[84rem] gap-x-16 gap-y-10 xl:grid-cols-[24rem_1fr]">
        <section>
          <h2 id="create-alert-label" class="text-xl font-extrabold text-ink">{{ $t('alerts.create') }}</h2>
          <form class="mt-3 grid grid-cols-2 gap-3" aria-labelledby="create-alert-label" novalidate @submit.prevent="addAlert">
            <SymbolField id="alert-symbol" v-model="symbol" class="col-span-2" />
            <div>
              <label for="alert-type" class="mb-1 block text-[0.9375rem] text-soft">{{ $t('alerts.condition') }}</label>
              <select id="alert-type" v-model="type" class="field">
                <option value="above">{{ $t('alerts.above') }}</option>
                <option value="below">{{ $t('alerts.below') }}</option>
              </select>
            </div>
            <div>
              <label for="alert-target" class="mb-1 block text-[0.9375rem] text-soft">{{ $t('alerts.target') }}</label>
              <input id="alert-target" v-model="targetPrice" type="number" inputmode="decimal" min="0" step="0.01" class="field">
            </div>
            <button type="submit" class="btn-primary col-span-2">{{ $t('alerts.createBtn') }}</button>
          </form>
          <p class="mt-2 min-h-[1.375rem] text-sm text-mute" role="status">
            <template v-if="loadingPrice">{{ $t('alerts.loadingPrice') }}</template>
            <template v-else-if="currentPrice">{{ symbol.toUpperCase() }}: {{ $t('alerts.currentAt', { price: fmtPrice(currentPrice, locale, currentCurrency) }) }}</template>
          </p>
          <HelpHint topic="alerts" />
        </section>

        <section class="min-w-0" aria-labelledby="alerts-label">
          <h2 id="alerts-label" class="pb-2 text-xl font-extrabold text-ink">{{ $t('alerts.list') }}</h2>
          <div v-if="loading" role="status" :aria-label="$t('common.loading')">
            <div v-for="i in 3" :key="i" class="flex h-16 items-center justify-between gap-6 border-t border-line"><div class="skeleton h-5 w-28" /><div class="skeleton h-5 w-24" /></div>
          </div>
          <p v-else-if="loadFailed" role="alert" class="text-base text-soft">
            {{ $t('alerts.loadFailed') }}
            <button type="button" class="min-h-[2.75rem] font-bold text-accent underline underline-offset-4" @click="loading = true; fetchAlerts()">{{ $t('common.retry') }}</button>
          </p>
          <p v-else-if="alerts.length === 0" class="max-w-prose text-base leading-relaxed text-soft">{{ $t('alerts.empty') }}</p>
          <ul v-else>
            <li v-for="a in rows" :key="a.id" class="flex min-h-[4rem] items-center gap-3 border-t border-line py-1.5" data-testid="alert-row">
              <div class="min-w-0 flex-1">
                <p class="flex flex-wrap items-center gap-x-2 text-[1.0625rem] text-ink">
                  <NuxtLink :to="`/terminal/stock/${a.symbol}`" class="font-bold underline-offset-4 hover:underline">{{ a.symbol }}</NuxtLink>
                  <span class="tabular-nums">{{ a.rule }}</span>
                  <span v-if="a.triggered" class="rounded-md bg-down px-2 py-0.5 text-[0.8125rem] font-bold leading-tight text-sky">{{ $t('alerts.triggered') }}</span>
                </p>
                <p v-if="a.price" class="text-[0.9375rem] tabular-nums text-mute">{{ $t('alerts.currentAt', { price: a.price }) }}<template v-if="!a.crossed && !a.triggered">, {{ $t('alerts.gapShort', { gap: a.gap }) }}</template></p>
              </div>
              <MountainChart v-if="a.prices && !a.triggered" class="hidden h-10 w-32 flex-none overflow-hidden rounded-lg bg-raised sm:block lg:w-48" :prices="a.prices" :trend="a.trend!" :level="a.targetPrice" mini />
              <template v-if="deletingId === a.id">
                <button type="button" class="min-h-[2.75rem] px-1 text-[0.9375rem] font-bold text-down" @click="deleteAlert(a.id)">{{ $t('common.del') }}</button>
                <button type="button" class="min-h-[2.75rem] px-1 text-[0.9375rem] font-semibold text-soft" @click="cancelDelete">{{ $t('common.cancel') }}</button>
              </template>
              <template v-else>
                <button v-if="a.triggered" type="button" class="btn-line min-h-[2.75rem] flex-none px-4" :title="$t('alerts.rearmTitle')" @click="rearmAlert(a.id)">{{ $t('alerts.rearm') }}</button>
                <button type="button" class="icon-btn text-mute hover:text-down" :title="$t('common.delete')" :aria-label="$t('alerts.deleteOne', { symbol: a.symbol })" @click="a.triggered ? deleteAlert(a.id) : confirmDelete(a.id)"><X class="h-5 w-5" aria-hidden="true" /></button>
              </template>
            </li>
          </ul>
        </section>
      </div>
    </div>
  </div>
</template>
