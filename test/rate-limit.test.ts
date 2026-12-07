import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { AUTH_RATE_LIMIT_DEFAULT, authRateLimitMax, createRateLimiter } from '../utils/auth/rateLimit.ts'

describe('authRateLimitMax', () => {
  it('raises the limit only outside production with BILLING_ENV test or dev', () => {
    assert.equal(authRateLimitMax({ BILLING_ENV: 'test', NODE_ENV: 'development', AUTH_RATE_LIMIT_MAX: '1000' }), 1000)
    assert.equal(authRateLimitMax({ BILLING_ENV: 'dev', AUTH_RATE_LIMIT_MAX: '50' }), 50)
    assert.equal(authRateLimitMax({ BILLING_ENV: 'test', AUTH_RATE_LIMIT_MAX: '50' }), 50)
  })

  it('keeps the default in production even when the variable is set', () => {
    assert.equal(authRateLimitMax({ NODE_ENV: 'production', BILLING_ENV: 'test', AUTH_RATE_LIMIT_MAX: '1000' }), AUTH_RATE_LIMIT_DEFAULT)
    assert.equal(authRateLimitMax({ NODE_ENV: 'production', BILLING_ENV: 'dev', AUTH_RATE_LIMIT_MAX: '1000' }), AUTH_RATE_LIMIT_DEFAULT)
  })

  it('keeps the default when BILLING_ENV is not test or dev', () => {
    assert.equal(authRateLimitMax({ AUTH_RATE_LIMIT_MAX: '1000' }), AUTH_RATE_LIMIT_DEFAULT)
    assert.equal(authRateLimitMax({ BILLING_ENV: 'live', AUTH_RATE_LIMIT_MAX: '1000' }), AUTH_RATE_LIMIT_DEFAULT)
    assert.equal(authRateLimitMax({ BILLING_ENV: 'Test', AUTH_RATE_LIMIT_MAX: '1000' }), AUTH_RATE_LIMIT_DEFAULT)
  })

  it('keeps the default for missing, zero or non-integer values, and with no env at all', () => {
    assert.equal(authRateLimitMax({ BILLING_ENV: 'test' }), AUTH_RATE_LIMIT_DEFAULT)
    assert.equal(authRateLimitMax({ BILLING_ENV: 'test', AUTH_RATE_LIMIT_MAX: '0' }), AUTH_RATE_LIMIT_DEFAULT)
    assert.equal(authRateLimitMax({ BILLING_ENV: 'test', AUTH_RATE_LIMIT_MAX: 'lots' }), AUTH_RATE_LIMIT_DEFAULT)
    assert.equal(authRateLimitMax(undefined), AUTH_RATE_LIMIT_DEFAULT)
  })

  it('the default limiter blocks the 11th attempt in a window', () => {
    let t = 0
    const limiter = createRateLimiter({ max: authRateLimitMax({}), windowMs: 1000, now: () => t })
    for (let i = 0; i < AUTH_RATE_LIMIT_DEFAULT; i++) assert.equal(limiter.hit('ip').allowed, true)
    assert.equal(limiter.hit('ip').allowed, false)
  })
})
