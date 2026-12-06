import { test } from 'node:test'
import assert from 'node:assert/strict'
import en from '../i18n/locales/en.ts'
import es from '../i18n/locales/es.ts'
import { nodeDefinitions } from '../utils/pipeline/nodeDefinitions.ts'
import { nodeKey } from '../utils/pipeline/nodeText.ts'
import { snapshotGraph } from '../utils/pipeline/snapshot.ts'

const at = (dict: any, path: string) => path.split('.').reduce((o, k) => o?.[k], dict)

test('normalize output has a translated label in both locales', () => {
  const def = nodeDefinitions.find(d => d.type === 'normalize')!
  const out = def.outputs.find(o => o.id === 'normalized')!
  assert.equal(out.label, 'Rebased Series')
  assert.equal(at(en, nodeKey.output('normalize', 'normalized')), 'Rebased Series')
  assert.equal(at(es, nodeKey.output('normalize', 'normalized')), 'Serie rebasada')
})

test('editor controls, saver row buttons and hint mention the new labels in en and es', () => {
  for (const dict of [en, es]) {
    for (const k of ['editor.zoomIn', 'editor.zoomOut', 'editor.fitView', 'editor.lockCanvas', 'editor.unlockCanvas', 'editor.tutorial']) {
      assert.equal(typeof at(dict, k), 'string', k)
    }
    for (const k of ['saver.renameItem', 'saver.downloadItem', 'saver.deleteItem']) {
      assert.match(at(dict, k), /\{name\}/, k)
    }
    assert.match(at(dict, 'editor.connectHint'), /Ctrl\+Z/)
  }
})

test('undo snapshot drops results so a restored graph is rebuilt by the runner', () => {
  const nodes = [{ id: 'a', type: 'custom', position: { x: 1, y: 2 }, data: { type: 'priceFeed', result: { big: [1, 2] } } }]
  const snap = snapshotGraph(nodes, [])
  assert.equal(snap.nodes[0].data.result, undefined)
  assert.deepEqual(snap.nodes[0].position, { x: 1, y: 2 })
})
