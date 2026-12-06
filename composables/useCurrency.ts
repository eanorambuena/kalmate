import { computed, ref, watch, onMounted } from 'vue'
import { fmtNumber } from '../utils/format'

const STORAGE_KEY = 'kalmate-currency'

function detectCurrency(): 'CLP' | 'USD' {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone
    if (tz.includes('Santiago') || tz.includes('Chile')) return 'CLP'
  } catch {}
  return 'USD'
}

const currency = ref<'CLP' | 'USD'>(detectCurrency())

onMounted(() => {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (saved === 'CLP' || saved === 'USD') currency.value = saved
  } catch {}
})

watch(currency, (c) => {
  try { localStorage.setItem(STORAGE_KEY, c) } catch {}
})

export function useCurrency() {
  const { locale } = useI18n()

  function formatPrice(value: number | undefined | null, decimals?: number): string {
    if (value == null || isNaN(value)) return '-'
    const d = decimals ?? (currency.value === 'CLP' ? 0 : 2)
    return '$' + fmtNumber(value, locale.value, d)
  }

  function formatChange(value: number | undefined | null): string {
    if (value == null || isNaN(value)) return '-'
    const sign = value >= 0 ? '+' : ''
    return sign + formatPrice(Math.abs(value)).replace('$', '')
  }

  function formatChangePercent(value: number | undefined | null): string {
    if (value == null || isNaN(value)) return '-'
    const sign = value >= 0 ? '+' : ''
    return sign + fmtNumber(value, locale.value, 2) + '%'
  }

  function toggleCurrency() {
    currency.value = currency.value === 'CLP' ? 'USD' : 'CLP'
  }

  const currencyLabel = computed(() => currency.value === 'CLP' ? 'CLP' : 'USD')

  return { currency, currencyLabel, formatPrice, formatChange, formatChangePercent, toggleCurrency }
}
