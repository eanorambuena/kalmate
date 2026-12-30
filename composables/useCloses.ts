import type { MaybeRefOrGetter } from 'vue'

/** Most symbols one request to /api/closes accepts. */
const PER_REQUEST = 12

/** Daily closes per symbol for the small mountains, asked for in the browser as symbols appear. Without them the rest of the page still works. */
export function useCloses(symbols: MaybeRefOrGetter<string[]>) {
  const closes = ref<Record<string, number[]>>({})
  const asked = new Set<string>()

  async function ask(batch: string[]) {
    try {
      const found = await $fetch<Record<string, number[]>>('/api/closes', { query: { symbols: batch.join(',') } })
      closes.value = { ...closes.value, ...found }
    } catch { /* the tables simply show no mountains */ }
  }

  function load(list: string[]) {
    const missing = list.filter(s => !asked.has(s))
    missing.forEach(s => asked.add(s))
    for (let i = 0; i < missing.length; i += PER_REQUEST) void ask(missing.slice(i, i + PER_REQUEST))
  }

  onMounted(() => watch(() => toValue(symbols), load, { immediate: true }))
  return closes
}
