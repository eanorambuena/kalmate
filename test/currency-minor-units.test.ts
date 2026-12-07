import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { toMajorCurrency } from '../utils/currencyMinorUnits.ts'

describe('toMajorCurrency', () => {
  it('converts pence (GBp / GBX) to pounds', () => {
    assert.deepEqual(toMajorCurrency('GBp', 1234), { currency: 'GBP', value: 12.34 })
    assert.deepEqual(toMajorCurrency('GBX', 500), { currency: 'GBP', value: 5 })
  })

  it('converts South African cents (ZAc / ZAC) to rand', () => {
    assert.deepEqual(toMajorCurrency('ZAc', 2550), { currency: 'ZAR', value: 25.5 })
    assert.deepEqual(toMajorCurrency('ZAC', 100), { currency: 'ZAR', value: 1 })
  })

  it('converts Israeli agorot (ILA) to shekels', () => {
    assert.deepEqual(toMajorCurrency('ILA', 1234), { currency: 'ILS', value: 12.34 })
  })

  it('passes major and unknown codes through unchanged', () => {
    assert.deepEqual(toMajorCurrency('GBP', 12.34), { currency: 'GBP', value: 12.34 })
    assert.deepEqual(toMajorCurrency('USD', 10), { currency: 'USD', value: 10 })
    assert.deepEqual(toMajorCurrency('XYZ', 10), { currency: 'XYZ', value: 10 })
    assert.deepEqual(toMajorCurrency(undefined, 10), { currency: undefined, value: 10 })
    assert.deepEqual(toMajorCurrency(null, 10), { currency: null, value: 10 })
  })
})
