import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { nodeDefinitions } from '../utils/pipeline/nodeDefinitions.ts'

const root = fileURLToPath(new URL('..', import.meta.url))
const read = (rel: string) => readFileSync(`${root}${rel}`, 'utf8')

/** Every file that describes pipeline nodes to visitors. */
const FILES = [
  'components/blog/pipeline-nodes-reference/En.vue',
  'components/blog/pipeline-nodes-reference/Es.vue',
  'components/blog/pipeline-nodes-reference/Pt.vue',
  'components/blog/advanced-pipeline-mean-reversion/En.vue',
  'components/blog/advanced-pipeline-mean-reversion/Es.vue',
  'components/blog/advanced-pipeline-mean-reversion/Pt.vue',
  'components/blog/first-pipeline-tutorial/En.vue',
  'components/blog/first-pipeline-tutorial/Es.vue',
  'components/blog/first-pipeline-tutorial/Pt.vue',
  'components/blog/understanding-market-indicators/En.vue',
  'components/blog/understanding-market-indicators/Es.vue',
  'components/blog/understanding-market-indicators/Pt.vue',
  'components/blog/what-is-a-financial-terminal/En.vue',
  'components/blog/what-is-a-financial-terminal/Es.vue',
  'components/blog/what-is-a-financial-terminal/Pt.vue',
  'pages/blog/index.vue',
  'pages/index.vue',
  'pages/terminal/pipeline.vue',
  'pages/terminal/pricing.vue',
  'components/pipeline/PipelineAI.vue',
  'components/pipeline/PipelineTutorial.vue',
  'components/pipeline/ProModal.vue',
]

const REMOVED_STRINGS = [
  'Telegram',
  'Multi Symbol',
  'Value Score',
  'multiSymbolInput',
  'telegramOutput',
  'emailOutput',
  'valueScore',
  'Holt',
  'ARIMA',
]

describe('pipeline node documentation', () => {
  it('the node reference documents every node label in nodeDefinitions', () => {
    const page = read('components/blog/pipeline-nodes-reference/En.vue')
    for (const def of nodeDefinitions) {
      assert.ok(page.includes(def.label), `pipeline-nodes-reference/En.vue is missing "${def.label}" (${def.type})`)
    }
  })

  for (const file of FILES) {
    it(`${file} does not mention removed nodes or old names`, () => {
      const text = read(file)
      for (const s of REMOVED_STRINGS) {
        assert.ok(!text.includes(s), `${file} contains "${s}"`)
      }
    })

    it(`${file} does not describe Email as a node or feature`, () => {
      const text = read(file)
      assert.ok(!/Email (node|output|alerts?|reports?)/i.test(text), `${file} describes an Email feature`)
      assert.ok(!/email node/i.test(text), `${file} mentions an email node`)
    })
  }
})

// Es/Pt articles must use the same node, port, field and option names the editor shows (i18n/locales/<lang>/nodes.ts).
describe('localized node reference matches the editor names', () => {
  for (const lang of ['es', 'pt'] as const) {
    it(`pipeline-nodes-reference/${lang === 'es' ? 'Es' : 'Pt'}.vue uses the ${lang} names from nodes.ts`, async () => {
      const nodes = (await import(`../i18n/locales/${lang}/nodes.ts`)).default as Record<string, any>
      const page = read(`components/blog/pipeline-nodes-reference/${lang === 'es' ? 'Es' : 'Pt'}.vue`)
      const names = (o?: Record<string, string>) => Object.values(o ?? {})
      for (const [type, n] of Object.entries(nodes)) {
        for (const name of [n.label, ...names(n.inputs), ...names(n.outputs), ...names(n.fields), ...names(n.options)]) {
          assert.ok(page.includes(name), `${lang} reference is missing "${name}" (${type})`)
        }
      }
      assert.ok(Object.keys(nodes).length === 0 || Object.keys(nodes).length >= nodeDefinitions.length, `${lang} nodes.ts is missing node types`)
    })
  }
})
