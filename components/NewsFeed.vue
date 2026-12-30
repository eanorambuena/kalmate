<script setup lang="ts">
const props = withDefaults(defineProps<{
  /** Limit the feed to one ticker (uses /api/news?symbol=). Omit for the general market feed. */
  symbol?: string
  /** Heading override, e.g. the per-stock feed title. */
  title?: string
}>(), { symbol: '', title: '' })

const { t } = useI18n()
interface NewsItem {
  title: string
  link: string
  publisher?: string
  publishedDate?: string
  summary?: string
}

const { data, pending, refresh } = await useAsyncData(
  props.symbol ? `market-news-${props.symbol}` : 'market-news',
  async () => {
    const result = await $fetch('/api/news', { query: props.symbol ? { symbol: props.symbol } : {} })
    return (result as NewsItem[]).slice(0, 8)
  },
  { default: () => [], server: false, lazy: true }
)

const news = computed(() => data.value)

function timeAgo(dateStr?: string): string {
  if (!dateStr) return ''
  const d = new Date(dateStr)
  const now = new Date()
  const diff = Math.floor((now.getTime() - d.getTime()) / 1000)
  if (diff < 60) return t('news.justNow')
  if (diff < 3600) return t('news.mAgo', { n: Math.floor(diff / 60) })
  if (diff < 86400) return t('news.hAgo', { n: Math.floor(diff / 3600) })
  return t('news.dAgo', { n: Math.floor(diff / 86400) })
}

let interval: ReturnType<typeof setInterval> | undefined
function start() { interval = setInterval(() => refresh(), 300000) }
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
  <section :aria-label="$t('news.aria')">
    <h2 class="flex items-center gap-2 pb-2 text-xl font-extrabold text-ink" aria-live="polite">
      <span>{{ title || $t('news.title') }}</span>
      <span v-if="pending" class="h-2 w-2 animate-pulse rounded-full bg-accent" :aria-label="$t('common.loading')" role="img" />
    </h2>
    <div v-if="pending && news.length === 0" :aria-label="$t('common.loading')" role="status">
      <div v-for="i in 5" :key="i" class="border-t border-line py-4">
        <div class="skeleton mb-2 h-4 w-full" />
        <div class="skeleton h-3 w-24" />
      </div>
    </div>
    <p v-else-if="news.length === 0" class="border-t border-line py-6 text-base text-mute">
      {{ $t('news.none') }}
    </p>
    <ul v-else>
      <li v-for="item in news" :key="item.link" class="border-t border-line">
        <a
          :href="item.link"
          target="_blank"
          rel="noopener noreferrer"
          class="group block py-3.5"
          :aria-label="$t('news.itemAria', { title: item.title, publisher: item.publisher || $t('news.unknown') })"
        >
          <span class="line-clamp-2 text-base font-semibold leading-snug text-ink underline-offset-4 group-hover:underline">{{ item.title }}</span>
          <span class="mt-0.5 block text-sm text-mute">
            <span v-if="item.publisher" class="font-semibold text-accent">{{ item.publisher }}</span>
            {{ timeAgo(item.publishedDate) }}
          </span>
        </a>
      </li>
    </ul>
  </section>
</template>
