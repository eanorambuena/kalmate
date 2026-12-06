import { test } from 'node:test'
import assert from 'node:assert/strict'
import { intlLocale, fmtNumber, fmtFixed, fmtBillions, fmtDate, currencySymbol, fmtCurrencyCode, fmtSigned } from '../utils/format.ts'

test('currencySymbol: USD is "US$" in Spanish, CLP and English keep "$"', () => {
  assert.equal(currencySymbol('USD', 'es'), 'US$')
  assert.equal(currencySymbol('USD', 'en'), '$')
  assert.equal(currencySymbol('CLP', 'es'), '$')
  assert.equal(currencySymbol('CLP', 'en'), '$')
})

test('fmtCurrencyCode: ISO code prefix with locale separators', () => {
  assert.equal(fmtCurrencyCode(9.99, 'en', 'USD'), 'USD 9.99')
  assert.equal(fmtCurrencyCode(9.99, 'es', 'USD'), 'USD 9,99')
  assert.equal(fmtCurrencyCode(null, 'es', 'USD'), '—')
})

test('intlLocale: maps app languages and falls back to en-US', () => {
  assert.equal(intlLocale('en'), 'en-US')
  assert.equal(intlLocale('es'), 'es-CL')
  assert.equal(intlLocale('fr'), 'en-US')
  assert.equal(intlLocale(undefined), 'en-US')
})

test('fmtNumber: separators follow the language (CLP amounts, share counts)', () => {
  assert.equal(fmtNumber(1234567, 'en'), '1,234,567')
  assert.equal(fmtNumber(1234567, 'es'), '1.234.567')
  assert.equal(fmtNumber(1234.5, 'es', 0, 6), '1.234,5')
  assert.equal(fmtNumber(0.123456, 'es', 0, 6), '0,123456')
})

test('fmtNumber: missing or non-finite values show a dash', () => {
  for (const v of [null, undefined, NaN, Infinity]) assert.equal(fmtNumber(v as any, 'en'), '—')
})

test('fmtFixed: always the same number of decimals', () => {
  assert.equal(fmtFixed(5, 'en'), '5.00')
  assert.equal(fmtFixed(5, 'es'), '5,00')
  assert.equal(fmtFixed(1.23456, 'es', 3), '1,235')
  assert.equal(fmtFixed(null, 'en'), '—')
})

test('fmtBillions: dollars in billions with locale decimals', () => {
  assert.equal(fmtBillions(1.25e9, 'en'), '$1.25B')
  assert.equal(fmtBillions(1.25e9, 'es'), 'US$1,25B')
  assert.equal(fmtBillions(undefined, 'en'), '—')
})

test('fmtDate: month names follow the language', () => {
  const d = new Date(Date.UTC(2026, 5, 15, 12))
  assert.match(fmtDate(d, 'en', { month: 'long', timeZone: 'UTC' }), /June/)
  assert.match(fmtDate(d, 'es', { month: 'long', timeZone: 'UTC' }), /junio/)
})

test('fmtSigned: keeps the minus for drops and adds "+" for gains', () => {
  assert.equal(fmtSigned(-1.5, 'en', 2), '-1.50')
  assert.equal(fmtSigned(-11.1, 'en', 2), '-11.10')
  assert.equal(fmtSigned(1.5, 'en', 2), '+1.50')
  assert.equal(fmtSigned(0, 'en', 2), '0.00')
  assert.equal(fmtSigned(-0.001, 'en', 2), '0.00')
  assert.equal(fmtSigned(0.001, 'en', 2), '0.00')
  assert.equal(fmtSigned(-1.234, 'en', 0), '-1')
  assert.equal(fmtSigned(-1234.5, 'es', 2), '-1.234,50')
  assert.equal(fmtSigned(null, 'en', 2), '—')
  assert.equal(fmtSigned(NaN, 'en', 2), '—')
})
