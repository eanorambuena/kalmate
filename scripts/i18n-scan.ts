// Finds user-visible text written straight into .vue templates instead of going through i18n.
// Exemptions (brand names, symbols, ignored elements, blog articles) come from scripts/i18n-exemptions.mjs,
// the same module eslint.config.mjs uses, so this scan and `pnpm lint:i18n` agree.
import fs from 'node:fs'
import path from 'node:path'
import { IGNORE_TEXT, IGNORE_PATTERN, IGNORE_NODES, isBlogArticle } from './i18n-exemptions.mjs'

const ROOTS = ['app.vue', 'error.vue', 'components', 'layouts', 'pages']
const IGNORE_TEXT_SET = new Set<string>(IGNORE_TEXT)
const IGNORE_RE = new RegExp(IGNORE_PATTERN, 'u')

const isIgnoredText = (text: string) => IGNORE_TEXT_SET.has(text) || IGNORE_RE.test(text)

function files(root: string, rel = ''): string[] {
  const p = path.join(root, rel)
  if (!fs.existsSync(p)) return []
  if (fs.statSync(p).isFile()) {
    return p.endsWith('.vue') && !isBlogArticle(rel) ? [rel] : []
  }
  return fs.readdirSync(p).flatMap(f => files(root, path.join(rel, f)))
}

export function scanTemplate(src: string): string[] {
  const m = src.match(/<template>([\s\S]*)<\/template>/)
  if (!m) return []
  let tpl = m[1]!.replace(/<!--[\s\S]*?-->/g, '')
  for (const node of IGNORE_NODES) {
    tpl = tpl.replace(new RegExp(`<${node}\\b[^>]*\\/>`, 'g'), '')
    tpl = tpl.replace(new RegExp(`<${node}\\b[\\s\\S]*?<\\/${node}>`, 'g'), '')
  }
  const out: string[] = []
  // Tags are matched quote-aware so `v-if="a > 0"` is not mistaken for the end of a tag.
  const TAG = /<\/?[A-Za-z][^>"']*(?:(?:"[^"]*"|'[^']*')[^>"']*)*\/?>/g
  for (const chunk of tpl.split(TAG)) {
    const text = chunk.replace(/\{\{[\s\S]*?\}\}/g, ' ').replace(/&[a-z#0-9]+;/gi, ' ').trim()
    if (text && !isIgnoredText(text)) out.push(text)
  }
  for (const a of tpl.matchAll(/\s(?:placeholder|title|aria-label|alt)="([^"]*)"/g)) {
    const value = a[1]!.trim()
    if (value && !isIgnoredText(value)) out.push(value)
  }
  return out
}

export function scanProject(root = '.'): Record<string, number> {
  const counts: Record<string, number> = {}
  for (const r of ROOTS) {
    for (const rel of files(root, r)) {
      const n = scanTemplate(fs.readFileSync(path.join(root, rel), 'utf8')).length
      if (n) counts[rel] = n
    }
  }
  return counts
}

if (process.argv[1]?.endsWith('i18n-scan.ts')) {
  const file = process.argv[2]
  if (file) console.log(scanTemplate(fs.readFileSync(file, 'utf8')).join('\n'))
  else console.log(JSON.stringify(scanProject(), null, 2))
}
