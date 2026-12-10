import { SITE_URL, SITE_NAME, REPO_URL } from '../utils/seo'

/**
 * Per-language <html lang> and Open Graph locale tags, site-wide JSON-LD (Organization + WebSite),
 * and `noindex` on the error page. Shared by app.vue and error.vue (the error page replaces app.vue,
 * so it needs its own call).
 *
 * No hreflang on purpose: the strategy is `no_prefix`, so every language is served from the
 * same URL (the choice lives in a cookie). hreflang alternates must point to distinct URLs;
 * emitting the same URL for each would be misleading. See docs/i18n-plan.md.
 */
export function useLocaleSeoHead() {
  const { locale, locales, t } = useI18n()
  const error = useError()
  const list = () => locales.value as Array<{ code: string; language?: string }>
  const og = (code: string) => (list().find(x => x.code === code)?.language ?? 'en-US').replace('-', '_')

  useHead(() => ({
    htmlAttrs: { lang: locale.value },
    meta: [
      { key: 'og:locale', property: 'og:locale', content: og(locale.value) },
      ...list()
        .filter(l => l.code !== locale.value)
        .map(l => ({ key: `og:locale:alternate:${l.code}`, property: 'og:locale:alternate', content: og(l.code) })),
      ...(error.value
        ? [{ key: 'robots', name: 'robots', content: 'noindex, follow' }]
        : []),
    ],
    script: [
      {
        key: 'ld-site',
        type: 'application/ld+json',
        innerHTML: JSON.stringify({
          '@context': 'https://schema.org',
          '@graph': [
            {
              '@type': 'Organization',
              '@id': `${SITE_URL}/#organization`,
              name: SITE_NAME,
              url: SITE_URL,
              logo: `${SITE_URL}/favicon.svg`,
              sameAs: [REPO_URL],
            },
            {
              '@type': 'WebSite',
              '@id': `${SITE_URL}/#website`,
              name: SITE_NAME,
              url: SITE_URL,
              description: t('seo.site.description'),
              inLanguage: ['en', 'es'],
              publisher: { '@id': `${SITE_URL}/#organization` },
            },
          ],
        }),
      },
    ],
  }))
}
