import { canonicalUrl, SITE_NAME, OG_IMAGE } from '../utils/seo'

export interface PageSeoOptions {
  /** Absolute canonical URL. Defaults to the current path (without query) on the production origin. */
  canonical?: string
  /** Keep the page out of search results (login, billing return, ...). Drops the canonical tag. */
  noindex?: boolean
  /** `article` for blog posts; `website` otherwise. */
  type?: 'website' | 'article'
  /** Interpolation params for the `seo.<page>.*` messages (e.g. `{ symbol }`). */
  params?: Record<string, unknown>
  /** Breadcrumb trail after "Home": message keys (or plain text) and paths. */
  breadcrumbs?: Array<{ name: string; path: string }>
  /** Extra JSON-LD objects for this page. */
  jsonLd?: () => Array<Record<string, unknown>>
  /** Override the `seo.<page>.title` / `.description` messages (e.g. blog posts keep theirs in `blog.*`). */
  title?: () => string
  description?: () => string
  extra?: (t: (k: string) => string) => Record<string, any>
}

/**
 * Sets the page title, description, canonical, Open Graph/Twitter tags, robots and JSON-LD
 * from the `seo.<page>.*` messages, so they follow the active language.
 * Optional keys: ogTitle, ogDescription, twTitle, twDescription (default to title/description).
 */
export function usePageSeo(page: string, opts: PageSeoOptions = {}) {
  const { t, te } = useI18n()
  const route = useRoute()
  const get = (k: string) => {
    const key = `seo.${page}.${k}`
    if (te(key)) return t(key, opts.params ?? {})
    return te(key, 'en') ? t(key, opts.params ?? {}, { locale: 'en' }) : ''
  }

  useHead(() => {
    const title = opts.title ? opts.title() : get('title')
    const description = opts.description ? opts.description() : get('description')
    const canonical = opts.canonical ?? canonicalUrl(route.path)
    const ogTitle = get('ogTitle') || title
    const ogDescription = get('ogDescription') || description
    const meta: Array<Record<string, string>> = [
      { key: 'description', name: 'description', content: description },
      { key: 'og:title', property: 'og:title', content: ogTitle },
      { key: 'og:description', property: 'og:description', content: ogDescription },
      { key: 'og:type', property: 'og:type', content: opts.type ?? 'website' },
      { key: 'og:site_name', property: 'og:site_name', content: SITE_NAME },
      { key: 'twitter:card', name: 'twitter:card', content: 'summary_large_image' },
      { key: 'twitter:title', name: 'twitter:title', content: get('twTitle') || ogTitle },
      { key: 'twitter:description', name: 'twitter:description', content: get('twDescription') || ogDescription },
      { key: 'twitter:image', name: 'twitter:image', content: OG_IMAGE },
    ]
    const keywords = get('keywords')
    if (keywords) meta.push({ key: 'keywords', name: 'keywords', content: keywords })
    if (opts.noindex) {
      meta.push({ key: 'robots', name: 'robots', content: 'noindex, follow' })
    } else {
      meta.push({ key: 'og:url', property: 'og:url', content: canonical })
    }

    const scripts: Array<Record<string, unknown>> = []
    if (!opts.noindex && opts.breadcrumbs?.length) {
      const trail = [
        { name: t('seo.breadcrumbs.home'), path: '/' },
        ...opts.breadcrumbs.map(b => ({ name: te(b.name) ? t(b.name) : b.name, path: b.path })),
      ]
      scripts.push({
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: trail.map((b, i) => ({ '@type': 'ListItem', position: i + 1, name: b.name, item: canonicalUrl(b.path) })),
      })
    }
    if (!opts.noindex && opts.jsonLd) scripts.push(...opts.jsonLd())

    const extra = opts.extra ? opts.extra(t) : {}
    return {
      ...extra,
      title,
      meta: [...meta, ...(extra.meta ?? [])],
      link: [...(opts.noindex ? [] : [{ key: 'canonical', rel: 'canonical', href: canonical }]), ...(extra.link ?? [])],
      script: [
        ...scripts.map((s, i) => ({ key: `ld-page-${i}`, type: 'application/ld+json', innerHTML: JSON.stringify(s) })),
        ...(extra.script ?? []),
      ],
    }
  })
}
