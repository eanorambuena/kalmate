import { afterEach, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { memoryKv } from '../utils/auth/kv.ts'
import { getQuote, getHistory } from '../utils/yahoo.ts'
import { DataError } from '../utils/dataError.ts'
import { checkAlerts } from '../utils/alerts.ts'
import { alertsKey, getAlerts, saveAlerts } from '../utils/store.ts'
import { InputError } from '../server/utils/validate.ts'
import { PIPELINE_BODY_MAX_BYTES, pipelineQueryFromRaw } from '../server/utils/pipelineBody.ts'

const realFetch = globalThis.fetch
afterEach(() => { globalThis.fetch = realFetch })

/** Serves Yahoo chart JSON per symbol; `calls` records each requested symbol. */
function mockYahoo(bySymbol: Record<string, unknown>, calls: string[] = []) {
  globalThis.fetch = (async (url: string) => {
    const symbol = decodeURIComponent(String(url).split('/chart/')[1]!.split('?')[0]!)
    calls.push(symbol)
    const body = bySymbol[symbol]
    if (body === undefined) return new Response('{}', { status: 404 })
    return new Response(JSON.stringify(body), { status: 200 })
  }) as typeof fetch
  return calls
}

const chart = (meta: Record<string, unknown>, quote: Record<string, unknown> = {}, timestamp?: number[]) =>
  ({ chart: { result: [{ meta: { symbol: 'X', ...meta }, timestamp, indicators: { quote: [quote] } }] } })

describe('getQuote', () => {
  it('throws DataError 404 when no price is present', async () => {
    mockYahoo({ X: chart({ chartPreviousClose: 10 }) })
    await assert.rejects(getQuote('X'), (e: unknown) => e instanceof DataError && e.status === 404)
  })

  it('leaves change, percent and previous close null without chartPreviousClose', async () => {
    mockYahoo({ X: chart({ regularMarketPrice: 50 }) })
    const q = await getQuote('X')
    assert.equal(q.regularMarketPrice, 50)
    assert.equal(q.regularMarketChange, null)
    assert.equal(q.regularMarketChangePercent, null)
    assert.equal(q.regularMarketPreviousClose, null)
  })

  it('computes change against a real previous close', async () => {
    mockYahoo({ X: chart({ regularMarketPrice: 110, chartPreviousClose: 100 }) })
    const q = await getQuote('X')
    assert.equal(q.regularMarketChange, 10)
    assert.equal(q.regularMarketChangePercent, 10)
  })

  it('leaves open/high/low/volume undefined when missing', async () => {
    mockYahoo({ X: chart({ regularMarketPrice: 50 }, { open: [null], high: [], volume: [Number.NaN] }) })
    const q = await getQuote('X')
    assert.equal(q.regularMarketOpen, undefined)
    assert.equal(q.regularMarketDayHigh, undefined)
    assert.equal(q.regularMarketDayLow, undefined)
    assert.equal(q.regularMarketVolume, undefined)
  })
})

describe('getHistory', () => {
  it('drops bars with any non-finite OHLC value', async () => {
    mockYahoo({ X: chart({}, {
      open: [1, null, 1, 1],
      high: [2, 2, Number.NaN, 2],
      low: [0.5, 0.5, 0.5, 0.5],
      close: [1.5, 1.5, 1.5, 1.5],
      volume: [100, 100, 100, null],
    }, [1, 2, 3, 4]) })
    const bars = await getHistory('X')
    assert.deepEqual(bars.map(b => b.timestamp), [1, 4])
    assert.equal(bars[1]!.volume, 0)
  })
})

describe('checkAlerts', () => {
  const alert = (id: string, symbol: string, extra: Record<string, unknown> = {}) =>
    ({ id, symbol, type: 'above' as const, targetPrice: 100, triggered: false, createdAt: '2026-01-01T00:00:00Z', ...extra })

  it('quotes each symbol once, writes once, skips failed quotes and leaves triggered alerts alone', async () => {
    const kv = memoryKv()
    let puts = 0
    const env = { KALMATE_KV: { ...kv, get: kv.get.bind(kv), delete: kv.delete?.bind(kv), put: (...a: Parameters<typeof kv.put>) => { puts++; return kv.put(...a) } } }
    const done = alert('t', 'AAPL', { triggered: true, lastChecked: 'old' })
    await saveAlerts('u', [alert('a1', 'AAPL'), alert('a2', 'AAPL', { targetPrice: 200 }), alert('b', 'FAIL'), done], env)
    puts = 0
    const calls = mockYahoo({ AAPL: chart({ regularMarketPrice: 150 }) })

    const results = await checkAlerts('u', env)

    assert.deepEqual(calls.sort(), ['AAPL', 'FAIL'])
    assert.equal(puts, 1)
    assert.deepEqual(results.map(r => [r.alert.id, r.triggered]), [['a1', true], ['a2', false]])
    const saved = await getAlerts('u', env)
    assert.equal(saved.find(a => a.id === 'b')!.lastChecked, undefined)
    assert.equal(saved.find(a => a.id === 't')!.lastChecked, 'old')
    assert.ok(await kv.get(alertsKey('u')))
  })

  it('keeps edits made while quotes were loading', async () => {
    const env = { KALMATE_KV: memoryKv() }
    await saveAlerts('u', [alert('gone', 'AAPL'), alert('kept', 'AAPL')], env)
    globalThis.fetch = (async () => {
      // The user deletes one alert and adds another while the quote is in flight.
      await saveAlerts('u', [alert('kept', 'AAPL'), alert('new', 'MSFT')], env)
      return new Response(JSON.stringify(chart({ regularMarketPrice: 150 })), { status: 200 })
    }) as typeof fetch

    await checkAlerts('u', env)

    const saved = await getAlerts('u', env)
    assert.deepEqual(saved.map(a => a.id), ['kept', 'new'])
    assert.equal(saved.find(a => a.id === 'kept')!.triggered, true)
    assert.equal(saved.find(a => a.id === 'new')!.triggered, false)
  })
})

describe('pipelineQueryFromRaw', () => {
  const code = (fn: () => unknown) => {
    try { fn() } catch (e) { return e instanceof InputError ? e.code : 'other' }
    return 'ok'
  }

  it('rejects oversized bodies with no Content-Length as queryTooLong', () => {
    assert.equal(code(() => pipelineQueryFromRaw('x'.repeat(PIPELINE_BODY_MAX_BYTES + 1))), 'queryTooLong')
  })

  it('rejects a declared oversized length as queryTooLong', () => {
    assert.equal(code(() => pipelineQueryFromRaw(undefined, PIPELINE_BODY_MAX_BYTES + 1)), 'queryTooLong')
  })

  it('turns invalid JSON or empty bodies into a validation error', () => {
    assert.equal(code(() => pipelineQueryFromRaw('{not json')), 'describePipeline')
    assert.equal(code(() => pipelineQueryFromRaw(undefined)), 'describePipeline')
  })

  it('returns the query from a valid body', () => {
    assert.equal(pipelineQueryFromRaw(new TextEncoder().encode('{"query":"kalman on AAPL"}')), 'kalman on AAPL')
  })
})

describe('getHistory on currency pairs', () => {
  it('skips a day whose close falls outside its own range', async () => {
    const original = globalThis.fetch
    const quote = { open: [995, 989], high: [995, 990], low: [988, 983], close: [959, 989], volume: [0, 0] }
    globalThis.fetch = (async () => new Response(JSON.stringify({ chart: { result: [{ timestamp: [1, 2], indicators: { quote: [quote] } }] } }))) as typeof fetch
    try {
      assert.deepEqual((await getHistory('USDCLP=X')).map(b => b.close), [989])
      assert.equal((await getHistory('X')).length, 2)
    } finally {
      globalThis.fetch = original
    }
  })
})
