// Finds user-visible text written straight into .vue templates instead of going through i18n.
import fs from 'node:fs'
import path from 'node:path'

const ROOTS = ['app.vue', 'error.vue', 'components', 'layouts', 'pages']
// Brand names, tickers and symbols that read the same in every language.
const IGNORE = /^(Kalmate|KALMATE|AAPL|MSFT|GOOGL|TSLA|NVDA|USD|CLP|UF|UTM|IPSA|S&P 500|NASDAQ|DOW|BTC|ETH|GitHub|Groq|Yahoo Finance|Kalman|Vue Flow|Nuxt)$/

// Blog articles are written once per language (components/blog/<slug>/{En,Es,Pt}.vue) by design.
const SKIP = /(^|[\\/])components[\\/]blog([\\/]|$)/

function files(p: string): string[] {
  if (SKIP.test(p)) return []
  if (!fs.existsSync(p)) return []
  if (fs.statSync(p).isFile()) return p.endsWith('.vue') ? [p] : []
  return fs.readdirSync(p).flatMap(f => files(path.join(p, f)))
}

export function scanTemplate(src: string): string[] {
  const m = src.match(/<template>([\s\S]*)<\/template>/)
  if (!m) return []
  const tpl = m[1].replace(/<!--[\s\S]*?-->/g, '').replace(/<(script|style|code|pre)\b[\s\S]*?<\/\1>/g, '')
  const out: string[] = []
  // Tags are matched quote-aware so `v-if="a > 0"` is not mistaken for the end of a tag.
  const TAG = /<\/?[A-Za-z][^>"']*(?:(?:"[^"]*"|'[^']*')[^>"']*)*\/?>/g
  for (const chunk of tpl.split(TAG)) {
    const text = chunk.replace(/\{\{[\s\S]*?\}\}/g, ' ').replace(/&[a-z#0-9]+;/gi, ' ').trim()
    if (/[A-Za-zÀ-ÿ]{2,}/.test(text) && !IGNORE.test(text)) out.push(text)
  }
  for (const a of tpl.matchAll(/\s(?:placeholder|title|aria-label|alt)="([^"]*[A-Za-z]{2,}[^"]*)"/g)) {
    if (!IGNORE.test(a[1])) out.push(a[1])
  }
  return out
}

export function scanProject(root = '.'): Record<string, number> {
  const counts: Record<string, number> = {}
  for (const f of ROOTS.flatMap(r => files(path.join(root, r)))) {
    const n = scanTemplate(fs.readFileSync(f, 'utf8')).length
    if (n) counts[path.relative(root, f)] = n
  }
  return counts
}

if (process.argv[1]?.endsWith('i18n-scan.ts')) {
  const file = process.argv[2]
  if (file) console.log(scanTemplate(fs.readFileSync(file, 'utf8')).join('\n'))
  else console.log(JSON.stringify(scanProject(), null, 2))
}
