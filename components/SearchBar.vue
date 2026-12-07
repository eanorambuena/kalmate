<script setup lang="ts">
interface SearchResult {
  symbol: string
  shortname?: string
  longname?: string
  exchange?: string
  quoteType?: string
}

const router = useRouter()
const query = ref('')
const results = ref<SearchResult[]>([])
const isOpen = ref(false)
const searching = ref(false)
const noResults = ref(false)
// -1 means no option is highlighted; Enter then picks the first result.
const activeIndex = ref(-1)
const listboxId = 'search-results'
const optionId = (i: number) => `search-option-${i}`
const activeId = computed(() =>
  isOpen.value && activeIndex.value >= 0 && activeIndex.value < results.value.length
    ? optionId(activeIndex.value)
    : undefined,
)
let debounceTimer: ReturnType<typeof setTimeout>
let blurTimer: ReturnType<typeof setTimeout> | undefined
// Results that arrive after the box lost focus must not reopen the list.
let focused = false

function onFocus() {
  clearTimeout(blurTimer)
  focused = true
  isOpen.value = true
}

function onBlur() {
  focused = false
  clearTimeout(blurTimer)
  blurTimer = setTimeout(() => {
    isOpen.value = false
    noResults.value = false
    activeIndex.value = -1
  }, 200)
}

function onKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape') {
    if (!isOpen.value) return
    e.preventDefault()
    isOpen.value = false
    activeIndex.value = -1
    return
  }
  const count = results.value.length
  if (count === 0 || query.value.length === 0) return
  if (e.key === 'ArrowDown') {
    e.preventDefault()
    isOpen.value = true
    activeIndex.value = activeIndex.value < 0 ? 0 : (activeIndex.value + 1) % count
  } else if (e.key === 'ArrowUp') {
    e.preventDefault()
    isOpen.value = true
    activeIndex.value = activeIndex.value <= 0 ? count - 1 : activeIndex.value - 1
  } else if (e.key === 'Enter' && isOpen.value) {
    e.preventDefault()
    const pick = results.value[activeIndex.value >= 0 ? activeIndex.value : 0]
    if (pick) selectSymbol(pick.symbol)
  }
}

onBeforeUnmount(() => {
  clearTimeout(debounceTimer)
  clearTimeout(blurTimer)
})

watch(query, (newVal) => {
  clearTimeout(debounceTimer)
  noResults.value = false
  activeIndex.value = -1
  if (newVal.length < 1) {
    results.value = []
    isOpen.value = false
    return
  }
  searching.value = true
  debounceTimer = setTimeout(async () => {
    try {
      const data = await $fetch(`/api/search?q=${encodeURIComponent(newVal)}`)
      results.value = (data as SearchResult[]).slice(0, 8)
      noResults.value = results.value.length === 0
      isOpen.value = focused
    } catch (e) {
      console.error(e)
      results.value = []
      noResults.value = true
      isOpen.value = focused
    } finally {
      searching.value = false
    }
  }, 300)
})

function selectSymbol(symbol: string) {
  clearTimeout(blurTimer)
  query.value = ''
  results.value = []
  isOpen.value = false
  noResults.value = false
  activeIndex.value = -1
  router.push(`/terminal/stock/${symbol}`)
}
</script>

<template>
  <div class="relative w-full max-w-md">
    <input
      v-model="query"
      type="text"
      :placeholder="$t('search.placeholder')"
      :aria-label="$t('search.aria')"
      role="combobox"
      :aria-expanded="isOpen && results.length > 0"
      aria-autocomplete="list"
      :aria-controls="listboxId"
      :aria-activedescendant="activeId"
      class="w-full bg-[#1a1a1a] border border-[#333] rounded px-3 py-1.5 text-sm text-white placeholder-[#888] focus:outline-none focus:border-[#00c853] font-sans"
      @focus="onFocus"
      @blur="onBlur"
      @keydown="onKeydown"
    />
    <div
      v-if="isOpen && query.length > 0"
      :id="listboxId"
      role="listbox"
      :aria-label="$t('search.results')"
      class="absolute top-full left-0 right-0 mt-1 bg-[#1a1a1a] border border-[#333] rounded shadow-xl z-50 max-h-80 overflow-y-auto"
    >
      <div v-if="searching" class="text-center text-[#ccc] py-3 text-xs" aria-live="polite">
        {{ $t('search.searching') }}
      </div>
      <div v-else-if="noResults" class="text-center text-[#ccc] py-3 text-xs" aria-live="polite">
        {{ $t('search.noResults', { query }) }}
      </div>
      <div
        v-for="(r, i) in results"
        :id="optionId(i)"
        :key="r.symbol"
        role="option"
        :aria-selected="i === activeIndex"
        :aria-label="$t('search.resultAria', { symbol: r.symbol, name: r.shortname || r.longname || '', exchange: r.exchange || '' })"
        class="w-full text-left px-3 py-2 cursor-pointer border-b border-[#222] last:border-0"
        :class="i === activeIndex ? 'bg-[#2a2a2a] ring-1 ring-inset ring-[#00c853]' : 'hover:bg-[#2a2a2a]'"
        @mousedown.prevent="selectSymbol(r.symbol)"
        @mousemove="activeIndex = i"
      >
        <div class="flex items-center justify-between">
          <span class="text-[#00c853] font-mono text-sm">{{ r.symbol }}</span>
          <span class="text-[#ccc] text-xs font-sans">{{ r.exchange }}</span>
        </div>
        <div v-if="r.shortname || r.longname" class="text-[#bbb] text-xs truncate font-sans">
          {{ r.shortname || r.longname }}
        </div>
      </div>
    </div>
  </div>
</template>
