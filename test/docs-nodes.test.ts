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
