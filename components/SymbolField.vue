<template>
  <div class="relative">
    <label :for="id" class="mb-1 block text-[0.9375rem] text-soft">{{ $t('table.symbol') }}</label>
    <input
      :id="id"
      v-model="symbol"
      type="text"
      placeholder="AAPL"
      autocapitalize="characters"
      autocomplete="off"
      spellcheck="false"
      class="field uppercase placeholder:normal-case"
      @blur="open = false"
      @focus="open = results.length > 0"
      @keydown.esc="open = false"
    >
    <div v-if="open && symbol" class="absolute left-0 top-full z-30 mt-1 w-[min(20rem,calc(100vw-2.5rem))] overflow-hidden rounded-2xl border border-line bg-panel shadow-xl">
      <p v-if="results.length === 0" class="px-4 py-3 text-base text-mute">{{ $t('search.noResults', { query: symbol }) }}</p>
      <button
        v-for="r in results" :key="r.symbol"
        type="button"
        class="flex min-h-[3rem] w-full items-center gap-3 border-t border-line px-4 text-left first:border-t-0 hover:bg-raised"
        @mousedown.prevent="pick(r.symbol)"
        @click="pick(r.symbol)"
      >
        <span class="flex-none text-base font-bold text-ink">{{ r.symbol }}</span>
        <span class="min-w-0 truncate text-[0.9375rem] text-mute">{{ r.shortname || r.longname }}</span>
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
interface Match { symbol: string; shortname?: string; longname?: string }

/** A ticker box that suggests matches while typing. */
defineProps<{ id: string }>()
const symbol = defineModel<string>({ required: true })

const DELAY_MS = 300
const SHOWN = 6
const results = ref<Match[]>([])
const open = ref(false)
let timer: ReturnType<typeof setTimeout> | undefined
/** The text just taken from the list, which needs no new suggestions. */
let picked = ''

watch(symbol, (text) => {
  clearTimeout(timer)
  if (!text || text === picked) {
    open.value = false
    return
  }
  timer = setTimeout(async () => {
    try {
      results.value = (await $fetch<Match[]>('/api/search', { query: { q: text } })).slice(0, SHOWN)
    } catch {
      results.value = []
    }
    // The form may have been sent, or the text changed, while the answer was on its way.
    open.value = symbol.value === text
  }, DELAY_MS)
})
onBeforeUnmount(() => clearTimeout(timer))

function pick(match: string) {
  picked = match
  symbol.value = match
  open.value = false
}
</script>
