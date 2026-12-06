import { readFileSync, readdirSync } from 'node:fs'
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'

// Keeps the e2e suite MECE: every flow in docs/e2e-coverage.md has exactly one owning test,
// and every test in e2e/ is listed there. See the rules at the top of that document.

const ROOT = new URL('..', import.meta.url).pathname
const E2E_DIR = `${ROOT}e2e`

interface Owner { id: string; file: string }
interface Row { id: string; file: string }

/** `test('area.flow: what it proves', ...)` -> the part before the first colon is the flow id. */
const TEST_CALL = /^\s*test\(\s*(['"`])((?:(?!\1).)*)\1/gm
const FLOW_ID = /^([a-z0-9]+(?:[.-][a-z0-9]+)+):\s/

export function parseSpec(source: string, file: string): { owners: Owner[]; untitled: string[] } {
  const owners: Owner[] = []
  const untitled: string[] = []
  for (const m of source.matchAll(TEST_CALL)) {
    const title = m[2]!
    const id = FLOW_ID.exec(title)?.[1]
    if (id) owners.push({ id, file })
    else untitled.push(`${file}: ${title}`)
  }
  return { owners, untitled }
}

export function parseCoverageDoc(markdown: string): Row[] {
  const rows: Row[] = []
  for (const line of markdown.split('\n')) {
    const m = /^\|\s*`([^`]+)`\s*\|\s*`([^`]+)`\s*\|/.exec(line)
    if (m) rows.push({ id: m[1]!, file: m[2]! })
  }
  return rows
}

function duplicates(ids: string[]): string[] {
  const seen = new Set<string>()
  const dup = new Set<string>()
  for (const id of ids) (seen.has(id) ? dup : seen).add(id)
  return [...dup]
}

const specFiles = readdirSync(E2E_DIR).filter(f => f.endsWith('.spec.ts')).sort()
const owners: Owner[] = []
const untitled: string[] = []
for (const f of specFiles) {
  const parsed = parseSpec(readFileSync(`${E2E_DIR}/${f}`, 'utf8'), `e2e/${f}`)
  owners.push(...parsed.owners)
  untitled.push(...parsed.untitled)
}
const rows = parseCoverageDoc(readFileSync(`${ROOT}docs/e2e-coverage.md`, 'utf8'))

describe('e2e coverage map (docs/e2e-coverage.md)', () => {
  it('finds specs, tests and rows', () => {
    assert.ok(specFiles.length > 0, 'no e2e/*.spec.ts files')
    assert.ok(owners.length > 0, 'no tests found')
    assert.ok(rows.length > 0, 'no rows found in the coverage doc')
  })

  it('every test title starts with a flow id ("area.flow: ...")', () => {
    assert.deepEqual(untitled, [])
  })

  it('no flow is owned by more than one test', () => {
    assert.deepEqual(duplicates(owners.map(o => o.id)), [])
  })

  it('no flow appears more than once in the doc', () => {
    assert.deepEqual(duplicates(rows.map(r => r.id)), [])
  })

  it('every flow in the doc has an owning test (no gaps)', () => {
    const owned = new Set(owners.map(o => o.id))
    assert.deepEqual(rows.filter(r => !owned.has(r.id)).map(r => r.id), [])
  })

  it('every test is listed in the doc (no unlisted tests)', () => {
    const listed = new Set(rows.map(r => r.id))
    assert.deepEqual(owners.filter(o => !listed.has(o.id)).map(o => `${o.id} (${o.file})`), [])
  })

  it('the doc points each flow at the spec file that owns it', () => {
    const fileOf = new Map(owners.map(o => [o.id, o.file]))
    const wrong = rows.filter(r => fileOf.has(r.id) && fileOf.get(r.id) !== r.file)
    assert.deepEqual(wrong.map(r => `${r.id}: doc says ${r.file}, test is in ${fileOf.get(r.id)}`), [])
  })

  it('spec files are one per area: a flow id prefix maps to a single file', () => {
    const filesByArea = new Map<string, Set<string>>()
    for (const o of owners) {
      const area = o.id.split('.')[0]!
      if (!filesByArea.has(area)) filesByArea.set(area, new Set())
      filesByArea.get(area)!.add(o.file)
    }
    const split = [...filesByArea].filter(([area, files]) => area !== 'visual' && files.size > 1)
    assert.deepEqual(split.map(([area, files]) => `${area}: ${[...files].join(', ')}`), [])
  })

  it('screenshots live only in visual.spec.ts, one per screen and viewport', () => {
    for (const f of specFiles) {
      const src = readFileSync(`${E2E_DIR}/${f}`, 'utf8')
      const hasScreenshot = /toHaveScreenshot\(/.test(src)
      assert.equal(hasScreenshot, f === 'visual.spec.ts', `${f}: toHaveScreenshot belongs only in visual.spec.ts`)
    }
    const visual = owners.filter(o => o.id.startsWith('visual.'))
    assert.ok(visual.length > 0, 'no visual tests')
    const screens = new Map<string, Set<string>>()
    for (const o of visual) {
      const [, screen, viewport] = o.id.split('.')
      assert.ok(viewport === 'desktop' || viewport === 'mobile', `${o.id}: viewport must be desktop or mobile`)
      if (!screens.has(screen!)) screens.set(screen!, new Set())
      screens.get(screen!)!.add(viewport!)
    }
    for (const [screen, viewports] of screens) {
      assert.deepEqual([...viewports].sort(), ['desktop', 'mobile'], `visual screen "${screen}" needs both viewports`)
    }
  })
})

describe('coverage parser', () => {
  it('reads flow ids from test titles and ignores helper calls', () => {
    const src = [
      "test('a.b: does a thing', async () => {})",
      "  test('c.d-e: another', async () => {})",
      "test.use({ viewport: {} })",
      "test.fail(true, 'known bug')",
    ].join('\n')
    assert.deepEqual(parseSpec(src, 'x').owners.map(o => o.id), ['a.b', 'c.d-e'])
  })

  it('reports a title without a flow id', () => {
    assert.equal(parseSpec("test('does a thing', async () => {})", 'x').untitled.length, 1)
  })

  it('reads table rows and skips headers and prose', () => {
    const md = '| Flow | Owning spec |\n| --- | --- |\n| `a.b` | `e2e/a.spec.ts` | text |\nplain `x.y` line'
    assert.deepEqual(parseCoverageDoc(md), [{ id: 'a.b', file: 'e2e/a.spec.ts' }])
  })
})
