// i18n lint only (`pnpm lint:i18n`): user-visible text must come from the locale files, never from literals.
// The locale files are TypeScript, so scripts/i18n-dump.ts writes them as JSON into .i18n-lint/ first.
import vueI18n from '@intlify/eslint-plugin-vue-i18n'
import vueParser from 'vue-eslint-parser'
import tsParser from '@typescript-eslint/parser'
// Exemptions are shared with scripts/i18n-scan.ts so both tools agree on what is user-visible text.
import { IGNORE_TEXT, IGNORE_PATTERN, IGNORE_NODES, BLOG_ARTICLE_GLOBS } from './scripts/i18n-exemptions.mjs'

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
        ignoreNodes: IGNORE_NODES,
      }],
      '@intlify/vue-i18n/no-missing-keys': 'error',
    },
  },
  {
    // Blog articles are written once per language (components/blog/<slug>/{En,Es}.vue); shared blog components stay linted.
    files: BLOG_ARTICLE_GLOBS,
    rules: {
      '@intlify/vue-i18n/no-raw-text': 'off',
    },
  },
]
