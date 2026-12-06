// i18n lint only (`pnpm lint:i18n`): user-visible text must come from the locale files, never from literals.
// The locale files are TypeScript, so scripts/i18n-dump.ts writes them as JSON into .i18n-lint/ first.
import vueI18n from '@intlify/eslint-plugin-vue-i18n'
import vueParser from 'vue-eslint-parser'
import tsParser from '@typescript-eslint/parser'

// Brand names, tickers, symbols and units that read the same in every language.
const BRAND = [
  '^\\s*$', '^[^\\p{L}]+$', '^(Kalmate|KALMATE|Kalman|Nuxt( 3)?|Vue( 3)?|Vue Flow|TypeScript|Tailwind CSS|TradingView( Charts)?|Yahoo Finance( API)?|Cloudflare Pages|Nitro Server|Google AdSense|GitHub|Groq|Fintual|Buda|MACH)$',
  '^[A-Z0-9^=./&-]{1,12}$', // tickers and acronyms: AAPL, ^GSPC, USDCLP=X, SMA, S&P
]

export default [
  { ignores: ['node_modules/**', '.nuxt/**', '.output/**', 'dist/**', '.i18n-lint/**', 'test/**', 'e2e/**', 'scripts/**', 'docs/**', 'playwright-report/**', 'test-results/**'] },
  ...vueI18n.configs['flat/base'],
  {
    files: ['**/*.vue', '**/*.ts'],
    languageOptions: {
      parser: vueParser,
      parserOptions: { parser: tsParser, ecmaVersion: 'latest', sourceType: 'module', extraFileExtensions: ['.vue'] },
    },
    settings: {
      'vue-i18n': {
        localeDir: { pattern: './.i18n-lint/*.json', localeKey: 'file' },
        messageSyntaxVersion: '^10.0.0',
      },
    },
  },
  {
    // Blog articles are written once per language (components/blog/<slug>/{En,Es,Pt}.vue), so raw text is expected there.
    files: ['**/*.vue'],
    ignores: ['components/blog/**'],
    rules: {
      '@intlify/vue-i18n/no-raw-text': ['error', { ignorePattern: BRAND.join('|'), ignoreNodes: ['v-icon', 'svg', 'style', 'script', 'code', 'pre'] }],
    },
  },
  {
    files: ['**/*.vue', '**/*.ts'],
    ignores: ['i18n/**'],
    rules: {
      '@intlify/vue-i18n/no-missing-keys': 'error',
      '@intlify/vue-i18n/no-unused-keys': ['warn', { extensions: ['.ts', '.vue'] }],
    },
  },
]
