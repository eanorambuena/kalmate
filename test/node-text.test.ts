import { test } from 'node:test'
import assert from 'node:assert/strict'
import es from '../i18n/locales/es.ts'
import pt from '../i18n/locales/pt.ts'
import en from '../i18n/locales/en.ts'
import { nodeDefinitions } from '../utils/pipeline/nodeDefinitions.ts'
import { legendLabelParts } from '../utils/pipeline/nodeText.ts'

const messages = { en, es, pt } as Record<string, any>
const lookup = (m: any, key: string) => key.split('.').reduce((o, k) => (o == null ? undefined : o[k]), m)

/** Runs useNodeText() with a minimal stand-in for the Nuxt i18n composable. */
async function nodeText(code: string) {
  ;(globalThis as any).useI18n = () => ({
    locale: { value: code },
    te: (k: string) => typeof lookup(messages[code], k) === 'string',
    t: (k: string) => lookup(messages[code], k) ?? k,
  })
  const { useNodeText } = await import('../composables/useNodeText.ts')
  return useNodeText()
}

test('displayLabel: a default label keeps its counter and takes the translated name', async () => {
  const nt = await nodeText('es')
  assert.equal(nt.displayLabel('Symbol'), es.nodes.symbolInput.label)
  assert.equal(nt.displayLabel('Symbol 3'), `${es.nodes.symbolInput.label} 3`)
})

test('displayLabel: a label typed by the user is shown untouched', async () => {
  const nt = await nodeText('pt')
  assert.equal(nt.displayLabel('My Apple chart'), 'My Apple chart')
  assert.equal(nt.displayLabel('Symbol x'), 'Symbol x')
  assert.equal(nt.displayLabel(''), '')
})

test('displayLabel: runner legend labels translate both the node and the port', async () => {
  const esText = await nodeText('es')
  assert.equal(esText.displayLabel('Price Feed 2 · Price Series'), `${es.nodes.priceFeed.label} 2 · ${es.nodes.priceFeed.outputs.priceSeries}`)
  const ptText = await nodeText('pt')
  assert.equal(ptText.displayLabel('Price Feed · Price'), `${pt.nodes.priceFeed.label} · ${pt.nodes.priceFeed.outputs.price}`)
  assert.notEqual(ptText.displayLabel('Price Feed · Price'), 'Price Feed · Price')
})

test('displayLabel: English returns the English names', async () => {
  const nt = await nodeText('en')
  assert.equal(nt.displayLabel('Price Feed 2 · Price Series'), 'Price Feed 2 · Price Series')
})

test('legendLabelParts: only matches "<default label> · <output port>"', () => {
  assert.deepEqual(legendLabelParts('Price Feed 2 · Price Series', nodeDefinitions), { type: 'priceFeed', n: '2', portId: 'priceSeries' })
  assert.equal(legendLabelParts('Price Feed · Nope', nodeDefinitions), null)
  assert.equal(legendLabelParts('My line · Price', nodeDefinitions), null)
  assert.equal(legendLabelParts('Price Feed', nodeDefinitions), null)
})

test('currencyName: names come from Intl in the active language', async () => {
  const enText = await nodeText('en')
  assert.equal(enText.currencyName('CLP'), 'Chilean Peso')
  const esText = await nodeText('es')
  assert.equal(esText.currencyName('CLP').toLowerCase(), 'peso chileno')
  const ptText = await nodeText('pt')
  assert.equal(ptText.currencyName('USD').toLowerCase(), 'dólar americano')
})

test('currencyName: an invalid code falls back to the code itself', async () => {
  const nt = await nodeText('es')
  assert.equal(nt.currencyName('???'), '???')
})
