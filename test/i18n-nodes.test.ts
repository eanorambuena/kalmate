import { test } from 'node:test'
import assert from 'node:assert/strict'
import en from '../i18n/locales/en.ts'
import es from '../i18n/locales/es.ts'
import pt from '../i18n/locales/pt.ts'
import { nodeDefinitions, currencies } from '../utils/pipeline/nodeDefinitions.ts'
import { templates } from '../utils/pipeline/templates.ts'
import { nodeKey, requiredNodeKeys, defaultLabelParts } from '../utils/pipeline/nodeText.ts'

const langs = { en, es, pt } as Record<string, any>

function lookup(messages: any, key: string): unknown {
  return key.split('.').reduce((o, k) => (o == null ? undefined : o[k]), messages)
}

for (const [code, messages] of Object.entries(langs)) {
  test(`${code}: every node type, port, field and option has text`, () => {
    const missing: string[] = []
    for (const def of nodeDefinitions) {
      for (const key of requiredNodeKeys(def)) {
        const v = lookup(messages, key)
        if (typeof v !== 'string' || v.trim() === '') missing.push(key)
      }
    }
    assert.deepEqual(missing, [])
  })

  test(`${code}: no leftover keys for nodes, ports or options that no longer exist`, () => {
    const required = new Set(nodeDefinitions.flatMap(requiredNodeKeys))
    const stray: string[] = []
    for (const [type, node] of Object.entries<any>(messages.nodes)) {
      for (const [k, v] of Object.entries<any>(node)) {
        if (v && typeof v === 'object') {
          for (const sub of Object.keys(v)) if (!required.has(`nodes.${type}.${k}.${sub}`)) stray.push(`nodes.${type}.${k}.${sub}`)
        } else if (!required.has(`nodes.${type}.${k}`)) stray.push(`nodes.${type}.${k}`)
      }
    }
    assert.deepEqual(stray, [])
  })

  test(`${code}: every starter template and port type has text`, () => {
    for (const tpl of templates) {
      assert.ok(lookup(messages, `editor.templates.${tpl.id}.name`), `${code} template name ${tpl.id}`)
      assert.ok(lookup(messages, `editor.templates.${tpl.id}.description`), `${code} template description ${tpl.id}`)
    }
    for (const type of ['any', 'symbol', 'price', 'series', 'signal', 'scalar']) {
      assert.ok(lookup(messages, `editor.portTypes.${type}`), `${code} port type ${type}`)
    }
  })
}

test('English locale text matches the definitions (the fallback and the AI planner agree with the UI)', () => {
  for (const def of nodeDefinitions) {
    assert.equal(lookup(en, nodeKey.label(def.type)), def.label)
    assert.equal(lookup(en, nodeKey.description(def.type)), def.description)
    for (const p of def.inputs) assert.equal(lookup(en, nodeKey.input(def.type, p.id)), p.label)
    for (const p of def.outputs) assert.equal(lookup(en, nodeKey.output(def.type, p.id)), p.label)
    for (const p of def.params ?? []) assert.equal(lookup(en, nodeKey.field(def.type, p.key)), p.label)
  }
  for (const tpl of templates) {
    assert.equal(lookup(en, `editor.templates.${tpl.id}.name`), tpl.name)
    assert.equal(lookup(en, `editor.templates.${tpl.id}.description`), tpl.description)
  }
})

test('default node labels like "Price Feed 2" are recognised, custom labels are left alone', () => {
  assert.deepEqual(defaultLabelParts('Price Feed 2', nodeDefinitions), { type: 'priceFeed', n: '2' })
  assert.deepEqual(defaultLabelParts('Chart', nodeDefinitions), { type: 'chartOutput', n: '' })
  assert.deepEqual(defaultLabelParts('Candle Chart 7', nodeDefinitions), { type: 'candleChart', n: '7' })
  assert.equal(defaultLabelParts('AAPL', nodeDefinitions), null)
  assert.equal(defaultLabelParts('Price Feed for Apple', nodeDefinitions), null)
})

test('every currency in the node has a localized name', () => {
  for (const lang of ['en', 'es', 'pt']) {
    const names = new Intl.DisplayNames([lang], { type: 'currency' })
    for (const c of currencies) assert.ok(names.of(c.code), `${lang} ${c.code}`)
  }
})
