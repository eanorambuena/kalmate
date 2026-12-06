// Shared by eslint.config.mjs (`pnpm lint:i18n`) and scripts/i18n-scan.ts, so both tools exempt exactly the same text and files.

// Brand names, tickers, indicator acronyms, currency codes and units that read the same in every language.
// Keep this list explicit: an all-caps word such as SAVE or OK is English and must be translated.
export const IGNORE_TEXT = [
  'KALMATE', 'Kalmate', 'Kalman', 'Nuxt', 'Vue', 'Vue Flow', 'TypeScript', 'Tailwind CSS', 'TradingView', 'Yahoo Finance',
  'Cloudflare Pages', 'Google AdSense', 'GitHub', 'Groq', 'Fintual', 'Buda', 'MACH', 'mindicador.cl', '⌘', 'CLP', 'USD', 'UF', 'UTM',
  'AAPL', 'MSFT', 'GOOGL', 'TSLA', 'NVDA', 'IPSA', 'S&P 500', 'S&P', 'NASDAQ', 'DOW', 'BTC', 'ETH',
  'SMA', 'EMA', 'RSI', 'MACD', 'ATR', 'VWAP', 'P/E', 'P/B', 'EV/EBITDA', 'ROE', 'ROA', 'BPA', 'EPS', 'API', '=X',
]

// Digits, symbols and punctuation only (no letters): 0-100, $, %, ^GSPC, =X, ->, ...
// A regular expression source (Unicode flag), so eslint and the scanner both use it.
export const IGNORE_PATTERN = [
  '^\\s*$',
  '^[^\\p{L}]+$',
].join('|')

// Elements whose text is never user-visible prose.
export const IGNORE_NODES = ['v-icon', 'svg', 'style', 'script', 'code', 'pre']

// Blog articles are written once per language (components/blog/<slug>/{En,Es}.vue), so raw text is expected there.
// Shared blog components (BlogArticle.vue, ...) stay linted.
export const BLOG_ARTICLE_GLOBS = ['components/blog/*/En.vue', 'components/blog/*/Es.vue']

const globToRegExp = (glob) => new RegExp(
  '^' + glob.split('*').map(part => part.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('[^/]*') + '$',
)
const BLOG_ARTICLE_REGEXPS = BLOG_ARTICLE_GLOBS.map(globToRegExp)

// `relPath` is relative to the project root, with either separator style.
export function isBlogArticle(relPath) {
  const posix = relPath.replace(/\\/g, '/').replace(/^\.\//, '')
  return BLOG_ARTICLE_REGEXPS.some(re => re.test(posix))
}
