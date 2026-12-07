import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { BillingError, billingFailure, toBillingError } from '../composables/useBilling.ts'

describe('checkout errors keep their reason', () => {
  it('a BillingError thrown inside checkout is rethrown as is, not remapped to network', () => {
    // checkout() throws BillingError('unknown') when the server answers without a URL. The catch must not
    // turn that into 'network' (billingFailure sees no HTTP status on a BillingError).
    const thrown = new BillingError('unknown')
    assert.equal(billingFailure(thrown), 'network')
    assert.equal(toBillingError(thrown), thrown)
    assert.equal(toBillingError(thrown).failure, 'unknown')
  })

  it('other errors are mapped by their HTTP status', () => {
    assert.equal(toBillingError({ statusCode: 401 }).failure, 'signIn')
    assert.equal(toBillingError({ statusCode: 503 }).failure, 'unavailable')
    assert.equal(toBillingError(new Error('socket hang up')).failure, 'network')
  })

  it('an unknown 409 is unknown, not alreadyPro; a coded alreadyPro stays alreadyPro', () => {
    assert.equal(billingFailure({ statusCode: 409, data: { data: { code: 'mystery' } } }), 'unknown')
    assert.equal(billingFailure({ statusCode: 409, data: { data: { code: 'alreadyPro' } } }), 'alreadyPro')
    assert.equal(billingFailure({ statusCode: 409, data: { data: { code: 'checkoutInProgress' } } }), 'checkoutInProgress')
  })
})
