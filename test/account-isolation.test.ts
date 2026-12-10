import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { memoryKv } from '../utils/auth/kv.ts'
import { registerUser, createSession, lookupSession } from '../utils/auth/accounts.ts'
import { memoryAccountDb } from '../utils/auth/users.ts'
import {
  addAlert, addHolding, getAlerts, getPortfolio, removeAlert, removeHolding, updateAlert, updateHolding,
  alertsKey, portfolioKey, saveAlerts, MAX_ALERTS,
} from '../utils/store.ts'
import { checkAlerts } from '../utils/alerts.ts'
import { boundedNumber, InputError, requiredSymbol, optionalText, symbolList } from '../server/utils/validate.ts'

// Each account gets its own in-memory KV, mimicking the shared KALMATE_KV binding.
function env() {
  return { KALMATE_KV: memoryKv() }
}

const holding = (id: string, symbol = 'AAPL') => ({ id, symbol, shares: 1, avgPrice: 10, notes: '', createdAt: '2026-01-01T00:00:00Z' })
const alert = (id: string) => ({ id, symbol: 'AAPL', type: 'above' as const, targetPrice: 100, triggered: false, createdAt: '2026-01-01T00:00:00Z' })

describe('per-account storage keys', () => {
  it('namespaces portfolio and alert keys by user id', () => {
    assert.equal(portfolioKey('u-1'), 'portfolio:u-1')
    assert.equal(alertsKey('u-1'), 'alerts:u-1')
  })
})

describe('user A cannot see or change user B data', () => {
  it('lists only the caller\'s holdings and alerts', async () => {
    const e = env()
    await addHolding('user-a', holding('h-a'), e)
    await addHolding('user-b', holding('h-b', 'MSFT'), e)
    await addAlert('user-b', alert('al-b'), e)
    assert.deepEqual((await getPortfolio('user-a', e)).holdings.map(h => h.id), ['h-a'])
    assert.deepEqual(await getAlerts('user-a', e), [])
    assert.deepEqual((await getPortfolio('user-b', e)).holdings.map(h => h.id), ['h-b'])
  })

  it('cannot update or delete another user\'s holding by id', async () => {
    const e = env()
    await addHolding('user-b', holding('h-b'), e)
    assert.equal(await updateHolding('user-a', 'h-b', { shares: 999 }, e), false, 'update is a miss for A')
    assert.equal(await removeHolding('user-a', 'h-b', e), false, 'delete is a miss for A')
    const b = await getPortfolio('user-b', e)
    assert.equal(b.holdings.length, 1)
    assert.equal(b.holdings[0]!.shares, 1, 'B holding unchanged')
  })

  it('cannot update or delete another user\'s alert by id', async () => {
    const e = env()
    await addAlert('user-b', alert('al-b'), e)
    assert.equal(await updateAlert('user-a', 'al-b', { triggered: true }, e), false)
    assert.equal(await removeAlert('user-a', 'al-b', e), false)
    assert.equal((await getAlerts('user-b', e))[0]!.triggered, false)
  })

  it('a user can change and delete their own rows', async () => {
    const e = env()
    await addHolding('user-a', holding('h-a'), e)
    assert.equal(await updateHolding('user-a', 'h-a', { shares: 5 }, e), true)
    assert.equal((await getPortfolio('user-a', e)).holdings[0]!.shares, 5)
    assert.equal(await removeHolding('user-a', 'h-a', e), true)
    assert.equal(await removeHolding('user-a', 'h-a', e), false, 'second delete is not found')
  })

  it('alert checks only evaluate and update the caller\'s alerts', async () => {
    const e = env()
    await addAlert('user-b', alert('al-b'), e)
    const results = await checkAlerts('user-a', e)
    assert.deepEqual(results, [], 'A runs no checks on B alerts')
    assert.equal((await getAlerts('user-b', e))[0]!.lastChecked, undefined, 'B alert was not touched')
  })

  it('a session resolves to its own account, never another one', async () => {
    const db = memoryAccountDb()
    const a = await registerUser(db, 'user_a', 'password-a-1')
    const b = await registerUser(db, 'user_b', 'password-b-1')
    const tokenA = await createSession(db.kv, a)
    const seen = await lookupSession(db.kv, tokenA)
    assert.equal(seen?.id, a.id)
    assert.notEqual(seen?.id, b.id)
  })
})

describe('list caps', () => {
  it('addAlert refuses past MAX_ALERTS on the same read it writes', async () => {
    const e = env()
    await saveAlerts('u', Array.from({ length: MAX_ALERTS }, (_, i) => alert(`a${i}`)), e)
    assert.equal(await addAlert('u', alert('extra'), e), null)
    assert.equal((await getAlerts('u', e)).length, MAX_ALERTS)
  })
})

describe('input validation for account data', () => {
  it('bounds numbers to finite values in range, from JSON numbers or numeric strings', () => {
    assert.equal(boundedNumber(5, 'shares', 0, 10), 5)
    assert.equal(boundedNumber('2.5', 'shares', 0, 10), 2.5)
    for (const bad of [NaN, Infinity, -1, 11, '', 'abc', null, undefined, true, [1]]) {
      assert.throws(() => boundedNumber(bad, 'shares', 0, 10), (e: any) => e instanceof InputError && e.code === 'numberInvalid', String(bad))
    }
  })

  it('validates symbols with the shared validator', () => {
    assert.equal(requiredSymbol(' aapl '), 'AAPL')
    assert.throws(() => requiredSymbol('bad symbol!'), (e: any) => e.code === 'symbolInvalid')
    assert.throws(() => requiredSymbol(undefined, 'alertFieldsRequired'), (e: any) => e.code === 'alertFieldsRequired')
    assert.throws(() => requiredSymbol(['AAPL']), (e: any) => e.code === 'paramInvalid')
  })

  it('caps text length', () => {
    assert.equal(optionalText('  note ', 'notes', 500), 'note')
    assert.equal(optionalText('   ', 'notes', 500), undefined)
    assert.throws(() => optionalText('x'.repeat(501), 'notes', 500), (e: any) => e.code === 'textTooLong')
  })

  it('symbolList keeps the existing contract', () => {
    assert.deepEqual(symbolList('aapl,msft', 5), ['AAPL', 'MSFT'])
  })
})
