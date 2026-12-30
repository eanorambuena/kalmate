<script setup lang="ts">
import type { ChileIndicator } from '~/utils/types'
import { fmtNumber, fmtDate } from '~/utils/format'
import { chileIndicatorKey } from '~/utils/chile'

const { t, te, locale } = useI18n()

/** Translated indicator name; unknown codes keep the source name without its parenthetical. */
function indicatorName(ind: ChileIndicator): string {
  const key = chileIndicatorKey(ind.codigo)
  if (key && te(key)) return t(key)
  return ind.nombre.replace(/\(.*?\)/, '').trim()
}

const FORMAT_CONFIG: Record<string, { decimals: number; suffix?: string }> = {
  uf: { decimals: 0 },
  dolar: { decimals: 0 },
  euro: { decimals: 0 },
  utm: { decimals: 0 },
  ipc: { decimals: 1, suffix: '%' },
  tpm: { decimals: 1, suffix: '%' },
  libra_cobre: { decimals: 2, suffix: ' USD' },
  imacec: { decimals: 1, suffix: '%' },
  tasa_desempleo: { decimals: 2, suffix: '%' },
}

const { data, pending, error, refresh } = await useAsyncData<ChileIndicator[]>(
  'indicadores-chile',
  () => $fetch<ChileIndicator[]>('/api/indicadores-chile'),
  { default: () => [], server: false, lazy: true }
)

const indicators = computed(() => data.value || [])

function formatVal(ind: ChileIndicator): string {
  const cfg = FORMAT_CONFIG[ind.codigo] || { decimals: 2 }
  const val = ind.valor
  if (val == null || isNaN(val)) return '-'
  const fmt = fmtNumber(val, locale.value, cfg.decimals)
  return cfg.suffix ? `${fmt}${cfg.suffix}` : `$${fmt}`
}

function formatDate(fecha: string): string {
  try {
    const d = new Date(fecha)
    return fmtDate(d, locale.value)
  } catch {
    return fecha
  }
}

let interval: ReturnType<typeof setInterval> | undefined
function start() { interval = setInterval(() => refresh(), 600000) }
function stop() { clearInterval(interval) }
function onVisibility() {
  if (document.hidden) stop()
  else { refresh(); start() }
}

onMounted(() => {
  start()
  document.addEventListener('visibilitychange', onVisibility)
})

onUnmounted(() => {
  stop()
  document.removeEventListener('visibilitychange', onVisibility)
})
</script>

<template>
  <section>
    <h2 class="flex items-center gap-2 pb-2 text-xl font-extrabold text-ink">
      <span>{{ $t('chile.title') }}</span>
      <span v-if="pending" class="h-2 w-2 animate-pulse rounded-full bg-accent" aria-hidden="true" />
      <span v-if="pending" class="sr-only">{{ $t('common.updating') }}</span>
    </h2>
    <div v-if="error" role="alert" class="border-t border-line py-4 text-base text-soft">
      {{ $t('chile.loadFailed') }}
      <button type="button" class="ml-1 min-h-[2.75rem] font-bold text-accent underline underline-offset-4 disabled:opacity-50" :disabled="pending" @click="refresh()">{{ $t('common.retry') }}</button>
    </div>
    <div v-else-if="pending && indicators.length === 0" role="status" :aria-label="$t('common.loading')">
      <div v-for="i in 8" :key="i" class="flex h-12 items-center justify-between border-t border-line">
        <div class="skeleton h-4 w-32" />
        <div class="skeleton h-4 w-20" />
      </div>
    </div>
    <p v-else-if="indicators.length === 0" role="status" class="border-t border-line py-4 text-base text-mute">
      {{ $t('chile.none') }}
    </p>
    <dl v-else>
      <div v-for="ind in indicators" :key="ind.codigo" class="flex min-h-[3rem] items-center justify-between gap-4 border-t border-line py-1.5">
        <dt class="text-base text-ink">
          {{ indicatorName(ind) }}
          <span class="block text-[0.8125rem] leading-tight text-mute">{{ formatDate(ind.fecha) }}</span>
        </dt>
        <dd class="text-base font-bold tabular-nums text-ink">{{ formatVal(ind) }}</dd>
      </div>
    </dl>
    <p class="mt-2 text-[0.8125rem] text-mute">{{ $t('chile.source', { source: 'mindicador.cl' }) }}</p>
  </section>
</template>
