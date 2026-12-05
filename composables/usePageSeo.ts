/**
 * Sets the page title, description and social tags from the `seo.<page>.*` messages,
 * so they follow the active language. Optional keys: ogTitle, ogDescription, twTitle, twDescription.
 */
export function usePageSeo(page: string, opts: { canonical?: string; extra?: (t: (k: string) => string) => Record<string, any> } = {}) {
  const { t, te } = useI18n()
  const get = (k: string) => {
    const key = `seo.${page}.${k}`
    if (te(key)) return t(key)
    return te(key, 'en') ? t(key, {}, { locale: 'en' }) : ''
  }

  useHead(() => {
    const meta: Array<Record<string, string>> = [
      { name: 'description', content: get('description') },
      { name: 'keywords', content: get('keywords') },
    ]
    if (opts.canonical) {
      meta.push({ property: 'og:url', content: opts.canonical }, { property: 'og:type', content: 'website' })
      if (get('ogTitle')) meta.push({ property: 'og:title', content: get('ogTitle') })
      if (get('ogDescription')) meta.push({ property: 'og:description', content: get('ogDescription') })
      meta.push({ name: 'twitter:card', content: 'summary_large_image' })
      if (get('twTitle')) meta.push({ name: 'twitter:title', content: get('twTitle') })
      if (get('twDescription')) meta.push({ name: 'twitter:description', content: get('twDescription') })
    }
    return {
      title: get('title'),
      meta,
      ...(opts.canonical ? { link: [{ rel: 'canonical', href: opts.canonical }] } : {}),
      ...(opts.extra ? opts.extra(t) : {}),
    }
  })
}
