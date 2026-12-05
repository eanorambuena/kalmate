import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import en from '../i18n/locales/en/engine.ts'
import es from '../i18n/locales/es/engine.ts'
import pt from '../i18n/locales/pt/engine.ts'
import { ENGINE_ERRORS, ENGINE_ERROR_CODES, localizedError, codedError } from '../utils/pipeline/errors.ts'
import { executePipeline } from '../utils/pipeline/runner.ts'
import { generateWithLLM } from '../utils/pipeline/llm.ts'

const langs = { en, es, pt } as Record<string, Record<string, string>>

test('every error code has a key in en, es and pt', () => {
  for (const [lang, msgs] of Object.entries(langs)) {
    assert.deepEqual(ENGINE_ERROR_CODES.filter(c => !msgs[c]), [], `missing in ${lang}`)
    assert.deepEqual(Object.keys(msgs).filter(k => !(k in ENGINE_ERRORS)), [], `unknown keys in ${lang}`)
  }
})

test('English locale text equals the English fallback message', () => {
  for (const c of ENGINE_ERROR_CODES) assert.equal(en[c], ENGINE_ERRORS[c], c)
})

test('every code used in source is a registered code', () => {
  const files = ['utils/pipeline/runner.ts', 'utils/pipeline/llm.ts', 'composables/useAIPipeline.ts', 'utils/valuation.ts',
    ...(fs.readdirSync('server/api', { recursive: true }) as string[]).filter(f => f.endsWith('.ts')).map(f => `server/api/${f}`)]
  let seen = 0
  for (const f of files) {
    const src = fs.readFileSync(f, 'utf8')
    for (const m of src.matchAll(/(?:codedError\(|apiError\(\d+,|errorFrom\([^,()]+,|PipelineError\(|empty\([^,]+,)\s*'(\w+)'/g)) {
      seen++
      assert.ok(m[1]! in ENGINE_ERRORS, `${f}: unknown code ${m[1]}`)
    }
  }
  assert.ok(seen > 30)
})

test('runner results carry a code that matches the English error', async () => {
  const res = await executePipeline({
    nodes: [
      { id: 'a', type: 'mathOp', data: {} },
      { id: 'b', type: 'nope', data: {} },
      { id: 'c', type: 'smaIndicator', data: { period: 20 } },
    ],
    edges: [],
  } as any)
  assert.equal(res.a.errorCode, 'connectTwoInputs')
  assert.equal(res.b.errorCode, 'unknownNodeType')
  assert.equal(res.c.errorCode, 'needPoints')
  assert.deepEqual(res.c.errorParams, { count: 20 })
  assert.equal(res.c.error, 'Need at least 20 price points')
})

test('cycles are coded', async () => {
  const res = await executePipeline({
    nodes: [{ id: 'a', type: 'mathOp', data: {} }, { id: 'b', type: 'mathOp', data: {} }],
    edges: [
      { id: 'e1', source: 'a', target: 'b', sourceHandle: 'scalar', targetHandle: 'operandA' },
      { id: 'e2', source: 'b', target: 'a', sourceHandle: 'scalar', targetHandle: 'operandA' },
    ],
  } as any)
  assert.equal(res.a.errorCode, 'circularConnection')
})

test('LLM errors are coded', async () => {
  const r: any = await generateWithLLM('AAPL', { apiKey: '' } as any)
  assert.equal(r.errorCode, 'aiNotConfigured')
  const long: any = await generateWithLLM('x'.repeat(5000), { apiKey: 'k' } as any)
  assert.equal(long.errorCode, 'queryTooLong')
  assert.ok(long.errorParams.max > 0)
})

test('localizedError translates by code and falls back to English', () => {
  const t = (k: string, p: any) => `T:${k}:${JSON.stringify(p)}`
  const te = (k: string) => k !== 'engine.fetchFailed'
  assert.equal(localizedError(codedError('needPoints', { count: 3 }), t, te), 'T:engine.needPoints:{"count":3}')
  assert.equal(localizedError(codedError('fetchFailed'), t, te), 'Fetch failed')
  assert.equal(localizedError({ error: 'raw' }, t, te), 'raw')
  assert.equal(localizedError(undefined, t, te), '')
})
