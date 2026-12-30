import type { MaybeRefOrGetter } from 'vue'

/** Daily closes per symbol for the small mountains. Loaded once in the browser; without them the rest of the page still works. */
export function useCloses(symbols: MaybeRefOrGetter<string[]>) {
  const closes = ref<Record<string, number[]>>({})
  onMounted(async () => {
    const list = toValue(symbols)
    if (!list.length) return
    try {
      closes.value = await $fetch<Record<string, number[]>>('/api/closes', { query: { symbols: list.join(',') } })
    } catch { /* the tables simply show no mountains */ }
  })
  return closes
}
