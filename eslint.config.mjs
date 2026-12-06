// i18n lint only (`pnpm lint:i18n`): user-visible text must come from the locale files, never from literals.
// The locale files are TypeScript, so scripts/i18n-dump.ts writes them as JSON into .i18n-lint/ first.
import vueI18n from '@intlify/eslint-plugin-vue-i18n'
import vueParser from 'vue-eslint-parser'
import tsParser from '@typescript-eslint/parser'

// Brand names, tickers and units that read the same in every language.
const IGNORE_TEXT = [
  'KALMATE', 'Kalmate', 'Kalman', 'Nuxt', 'Vue', 'Vue Flow', 'TypeScript', 'Tailwind CSS', 'TradingView', 'Yahoo Finance',
  'Cloudflare Pages', 'Google AdSense', 'GitHub', 'Groq', 'Fintual', 'Buda', 'MACH', 'mindicador.cl', '⌘', 'CLP', 'USD', 'UF', 'UTM',
]
// Symbols, numbers, punctuation and tickers/acronyms (AAPL, ^GSPC, USDCLP=X, SMA, S&P).
const IGNORE_PATTERN = [
  '^\\s*$',
  '^[^\\p{L}]+$',
  '^[A-Z0-9^=./&-]{1,12}$',
].join('|')

export default [
  { ignores: ['node_modules/**', '.nuxt/**', '.output/**', 'dist/**', '.i18n-lint/**', 'test/**', 'e2e/**', 'scripts/**', 'docs/**', 'playwright-report/**', 'test-results/**'] },
  ...vueI18n.configs['flat/base'],
  {
    files: ['components/**/*.vue', 'pages/**/*.vue', 'layouts/**/*.vue', 'app.vue', 'error.vue'],
    languageOptions: {
      parser: vueParser,
      parserOptions: { parser: tsParser, ecmaVersion: 'latest', sourceType: 'module', extraFileExtensions: ['.vue'] },
    },
    settings: {
      'vue-i18n': {
        localeDir: { pattern: './.i18n-lint/{en,es}.json', localeKey: 'file' },
        messageSyntaxVersion: '^10.0.0',
      },
    },
    rules: {
      '@intlify/vue-i18n/no-raw-text': ['error', {
        ignorePattern: IGNORE_PATTERN,
        ignoreText: IGNORE_TEXT,
        ignoreNodes: ['v-icon', 'svg', 'style', 'script', 'code', 'pre'],
      }],
      '@intlify/vue-i18n/no-missing-keys': 'error',
    },
  },
  {
    // Blog articles are written once per language (components/blog/<slug>/{En,Es,Pt}.vue), so raw text is expected there.
    files: ['components/blog/**/*.vue'],
    rules: {
      '@intlify/vue-i18n/no-raw-text': 'off',
    },
  },
]
