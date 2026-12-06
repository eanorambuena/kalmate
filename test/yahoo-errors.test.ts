import { describe, it, beforeEach, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { getQuote, getQuotes, getHistory } from '../utils/yahoo.ts'
import { DataError } from '../utils/dataError.ts'
import { DataError as ServicesDataError } from '../utils/providers/services.ts'

const realFetch = globalThis.fetch

/** Replaces fetch with one answer per call (a Response or an Error to throw). */
function mockFetch(...answers: Array<Response | Error>) {
  let i = 0
  globalThis.fetch = (async () => {
    const next = answers[Math.min(i++, answers.length - 1)]!
    if (next instanceof Error) throw next
    return next
  }) as typeof fetch
}

const chartOk = () => new Response(JSON.stringify({
  chart: { result: [{ meta: { symbol: 'AAPL', regularMarketPrice: 10, chartPreviousClose: 9 }, indicators: { quote: [{}] } }] },
}), { status: 200, headers: { 'content-type': 'application/json' } })

async function errorOf(promise: Promise<unknown>): Promise<DataError> {
  try {
    await promise
  } catch (err) {
    assert.ok(err instanceof DataError, `expected DataError, got ${String(err)}`)
    return err
  }
  assert.fail('expected a rejection')
}

describe('yahoo upstream errors map to DataError', () => {
  beforeEach(() => { globalThis.fetch = realFetch })
  afterEach(() => { globalThis.fetch = realFetch })

  it('DataError is the same class from services and the yahoo util', () => {
    assert.equal(ServicesDataError, DataError)
  })

  it('an unknown symbol (Yahoo 404) gives a 404 DataError, not a retry', async () => {
    mockFetch(new Response('not found', { status: 404, statusText: 'Not Found' }))
    const err = await errorOf(getQuote('NOPE'))
    assert.equal(err.status, 404)
    assert.equal(err.transient, false)
  })

  it('history for an unknown symbol gives 404', async () => {
    mockFetch(new Response('not found', { status: 404 }))
    const err = await errorOf(getHistory('NOPE', '1mo', '1d'))
    assert.equal(err.status, 404)
  })

  it('other Yahoo HTTP failures give 502, and 5xx is transient', async () => {
    mockFetch(new Response('boom', { status: 500, statusText: 'Internal' }))
    const err = await errorOf(getQuote('AAPL'))
    assert.equal(err.status, 502)
    assert.equal(err.transient, true)
    mockFetch(new Response('no', { status: 403 }))
    assert.equal((await errorOf(getQuote('AAPL'))).status, 502)
  })

  it('network failures give 502 and timeouts give 502 but are not retried', async () => {
    mockFetch(new TypeError('fetch failed'))
    const network = await errorOf(getQuote('AAPL'))
    assert.equal(network.status, 502)
    assert.equal(network.transient, true)

    const timeout = new Error('The operation was aborted due to timeout')
    timeout.name = 'TimeoutError'
    mockFetch(timeout)
    const slow = await errorOf(getQuote('AAPL'))
    assert.equal(slow.status, 502)
    assert.equal(slow.transient, false)
  })

  it('a non-JSON body from Yahoo gives 502', async () => {
    mockFetch(new Response('<html>', { status: 200 }))
    assert.equal((await errorOf(getQuote('AAPL'))).status, 502)
  })

  it('a 200 response without chart metadata is a 404 (no such quote)', async () => {
    mockFetch(new Response(JSON.stringify({ chart: { result: null } }), { status: 200 }))
    assert.equal((await errorOf(getQuote('AAPL'))).status, 404)
  })

  it('a successful quote is returned unchanged', async () => {
    mockFetch(chartOk())
    const q = await getQuote('AAPL')
    assert.equal(q.symbol, 'AAPL')
    assert.equal(q.regularMarketPrice, 10)
  })

  it('getQuotes gives 404 when every symbol is unknown, and 502 when the failures are upstream', async () => {
    mockFetch(new Response('', { status: 404 }))
    const unknown = await errorOf(getQuotes(['NOPE1', 'NOPE2']))
    assert.equal(unknown.status, 404)

    mockFetch(new Response('', { status: 500 }))
    const upstream = await errorOf(getQuotes(['AAPL']))
    assert.equal(upstream.status, 502)
  })

  it('getQuotes keeps the quotes that did load', async () => {
    mockFetch(chartOk(), new Response('', { status: 404 }))
    const quotes = await getQuotes(['AAPL', 'NOPE'])
    assert.deepEqual(quotes.map(q => q.symbol), ['AAPL'])
  })
})
