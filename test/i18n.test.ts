import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { fileURLToPath } from 'node:url'
import en from '../i18n/locales/en.ts'
import es from '../i18n/locales/es.ts'
import pt from '../i18n/locales/pt.ts'
import { scanProject, scanTemplate } from '../scripts/i18n-scan.ts'

function flatten(obj: any, prefix = ''): Record<string, string> {
  const out: Record<string, string> = {}
  for (const [k, v] of Object.entries(obj ?? {})) {
    const key = prefix ? `${prefix}.${k}` : k
    if (v && typeof v === 'object') Object.assign(out, flatten(v, key))
    else out[key] = String(v)
  }
  return out
}
const params = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map(m => m[1]).sort()

const EN = flatten(en)
for (const [code, msgs] of [['es', es], ['pt', pt]] as const) {
  const L = flatten(msgs)
  test(`${code} has exactly the English keys`, () => {
    assert.deepEqual(Object.keys(EN).filter(k => !(k in L)), [], `missing in ${code}`)
    assert.deepEqual(Object.keys(L).filter(k => !(k in EN)), [], `extra in ${code}`)
  })
  test(`${code} keeps every {placeholder} and has no empty text`, () => {
    for (const k of Object.keys(EN)) {
      if (!(k in L)) continue
      assert.deepEqual(params(L[k]), params(EN[k]), `${code}:${k}`)
      assert.ok(EN[k] === '' || L[k].trim() !== '', `${code}:${k} is empty`)
    }
  })
}

test('scanner finds template text but ignores bindings, attributes with > and brand names', () => {
  const src = `<template><div v-if="a > 0" :title="t('x')">Hello world</div><p>{{ t('y') }}</p><b>Kalmate</b><i placeholder="Search here"></i></template>`
  assert.deepEqual(scanTemplate(src), ['Hello world', 'Search here'])
})

test('no file gains hardcoded template text (shrink test/i18n-baseline.json as files get translated)', () => {
  const baseline: Record<string, number> = JSON.parse(fs.readFileSync(new URL('./i18n-baseline.json', import.meta.url), 'utf8'))
  const now = scanProject(fileURLToPath(new URL('..', import.meta.url)))
  const worse = Object.entries(now).filter(([f, n]) => n > (baseline[f] ?? 0)).map(([f, n]) => `${f}: ${n} (allowed ${baseline[f] ?? 0})`)
  assert.deepEqual(worse, [], 'run `node --experimental-strip-types scripts/i18n-scan.ts <file>` to list them')
})
