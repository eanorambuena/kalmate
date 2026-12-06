import { test } from 'node:test'
import assert from 'node:assert/strict'
import en from '../i18n/locales/en.ts'
import es from '../i18n/locales/es.ts'
import { CHILE_INDICATOR_CODES, chileIndicatorKey } from '../utils/chile.ts'

const lookup = (catalog: any, key: string) => key.split('.').reduce((o, k) => o?.[k], catalog)

test('every known Chile indicator code has an en and es name', () => {
  for (const code of CHILE_INDICATOR_CODES) {
    const key = chileIndicatorKey(code)
    assert.equal(key, `chile.names.${code}`)
    assert.equal(typeof lookup(en, key!), 'string', `en ${key}`)
    assert.equal(typeof lookup(es, key!), 'string', `es ${key}`)
  }
})

test('unknown codes have no i18n key, so the source name is shown', () => {
  assert.equal(chileIndicatorKey('unknown_code'), null)
  assert.equal(chileIndicatorKey(''), null)
})

test('es names use Spanish accents for the known indicators', () => {
  assert.equal(lookup(es, 'chile.names.ipc'), 'Índice de Precios al Consumidor (IPC)')
  assert.equal(lookup(es, 'chile.names.uf'), 'Unidad de Fomento (UF)')
  assert.equal(lookup(en, 'chile.names.ipc'), 'Consumer Price Index (CPI)')
})
