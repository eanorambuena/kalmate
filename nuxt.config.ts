export default defineNuxtConfig({
  modules: ['@nuxtjs/tailwindcss', '@nuxtjs/i18n'],
  i18n: {
    locales: [
      { code: 'en', language: 'en-US', name: 'English', file: 'en.ts' },
      { code: 'es', language: 'es-CL', name: 'Español', file: 'es.ts' },
    ],
    defaultLocale: 'en',
    // Same URLs for every language; the choice lives in a cookie (browser language on first visit).
    strategy: 'no_prefix',
    detectBrowserLanguage: { useCookie: true, cookieKey: 'kalmate-locale', fallbackLocale: 'en' },
  },
  css: [
    '~/assets/css/main.css',
    '@vue-flow/core/dist/style.css',
    '@vue-flow/core/dist/theme-default.css',
    '@vue-flow/controls/dist/style.css',
  ],
  compatibilityDate: '2024-11-01',
  devtools: { enabled: process.env.NODE_ENV !== 'production' },
  experimental: {
    emitRouteChunkError: 'automatic-immediate',
    // Visible-link prefetch imports (and runs) every linked page chunk on load, e.g. the landing pulled the
    // pipeline editor and chart libraries (~450 kB). Prefetch on hover/focus/touch instead.
    defaults: { nuxtLink: { prefetchOn: { interaction: true, visibility: false } } },
  },
  nitro: {
    preset: 'cloudflare-pages',
  },
  app: {
    head: {
      htmlAttrs: {
        lang: 'en',
      },
      link: [
        { rel: 'manifest', href: '/manifest.json' },
        { rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' },
        { rel: 'alternate', type: 'application/rss+xml', title: 'Kalmate Blog', href: '/api/rss' },
      ],
      meta: [
        { charset: 'utf-8' },
        { name: 'viewport', content: 'width=device-width, initial-scale=1' },
        { name: 'description', content: 'Kalmate is an open-source financial terminal with delayed market quotes, a portfolio tracker, price alerts, a stock screener and a visual pipeline editor for indicators and statistical forecasts. Not investment advice.' },
        { name: 'keywords', content: 'kalmate, financial terminal, financial pipeline, visual node editor, data pipeline finance, open source trading platform, stock tracker, portfolio manager, stock screener, price alerts, candlestick charts, forex tracker, crypto tracker, yahoo finance, market analysis tools, bloomberg alternative' },

        // Open Graph
        { property: 'og:type', content: 'website' },
        { property: 'og:title', content: 'Kalmate — Open-Source Financial Terminal' },
        { property: 'og:description', content: 'Open-source financial terminal with delayed market quotes, portfolio tracking, price alerts, a stock screener and a visual pipeline editor. Not investment advice.' },
        { property: 'og:image', content: 'https://kalmate.pages.dev/og-image.png' },
        { property: 'og:image:width', content: '1200' },
        { property: 'og:image:height', content: '630' },
        { property: 'og:image:type', content: 'image/png' },
        { property: 'og:site_name', content: 'Kalmate' },

        // Twitter
        { name: 'twitter:card', content: 'summary_large_image' },
        { name: 'twitter:title', content: 'Kalmate — Open-Source Financial Terminal' },
        { name: 'twitter:description', content: 'Open-source financial terminal: quotes, charts, portfolio tracking and visual pipelines for stocks, forex and crypto.' },
        { name: 'twitter:image', content: 'https://kalmate.pages.dev/og-image.png' },

        // SEO
        { name: 'robots', content: 'index, follow, max-snippet:-1, max-image-preview:large' },
        { name: 'application-name', content: 'Kalmate' },
        { name: 'apple-mobile-web-app-capable', content: 'yes' },
        { name: 'apple-mobile-web-app-status-bar-style', content: 'black-translucent' },
        { name: 'theme-color', content: '#0a0a0a' },
        { name: 'msapplication-TileColor', content: '#0a0a0a' },
        { name: 'google-adsense-account', content: 'ca-pub-5127016522335908' },
        { name: 'google-site-verification', content: 'ETMJGDCplFUTbulIfX35-4WKsisdvvdKkhR_TZNkeb8' },
      ],
      // Page-level JSON-LD comes from usePageSeo; site-wide Organization/WebSite from useLocaleSeoHead.
    },
    // Default (in-place) mode, not 'out-in'. With out-in, navigating between login and pricing left the
    // leaving page mounted next to the entering one (the leave never finished, so both rendered in <main>
    // with duplicate testids). Root cause not found yet. The leaving page is positioned absolutely during
    // the transition instead (assets/css/main.css), so the layout does not jump.
    pageTransition: {
      name: 'page',
    },
  },
})
