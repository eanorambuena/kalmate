/**
 * Per-language <html lang> and Open Graph locale tags, shared by app.vue and error.vue
 * (the error page replaces app.vue, so it needs its own call).
 *
 * No hreflang on purpose: the strategy is `no_prefix`, so every language is served from the
 * same URL (the choice lives in a cookie). hreflang alternates must point to distinct URLs;
 * emitting the same URL for each would be misleading. See docs/i18n-plan.md.
 */
export function useLocaleSeoHead() {
  const { locale, locales } = useI18n()
  const list = () => locales.value as Array<{ code: string; language?: string }>
  const og = (code: string) => (list().find(x => x.code === code)?.language ?? 'en-US').replace('-', '_')

  useHead(() => ({
    htmlAttrs: { lang: locale.value },
    meta: [
      { key: 'og:locale', property: 'og:locale', content: og(locale.value) },
      ...list()
        .filter(l => l.code !== locale.value)
        .map(l => ({ key: `og:locale:alternate:${l.code}`, property: 'og:locale:alternate', content: og(l.code) })),
    ],
  }))
}
