<template>
  <span class="whitespace-nowrap font-bold tabular-nums" :class="tone">
    <template v-if="isNumber"><span aria-hidden="true">{{ value! > 0 ? '▲ ' : value! < 0 ? '▼ ' : '' }}</span>{{ fmtSigned(value, locale, 2) }}%</template>
    <template v-else>{{ missing }}</template>
  </span>
</template>

<script setup lang="ts">
import { fmtSigned } from '../utils/format'

/** A percent change with arrow, sign and color, so it never depends on color alone. `earth` is for brown surfaces. */
const props = withDefaults(defineProps<{ value: number | null | undefined; earth?: boolean; missing?: string }>(), { earth: false, missing: '—' })
const { locale } = useI18n()
const isNumber = computed(() => typeof props.value === 'number' && Number.isFinite(props.value))
const tone = computed(() => {
  const v = props.value
  if (!isNumber.value || !v) return props.earth ? 'text-dust' : 'text-mute'
  if (props.earth) return v > 0 ? 'text-earthup' : 'text-earthdown'
  return v > 0 ? 'text-up' : 'text-down'
})
</script>
