import { test } from 'node:test'
import assert from 'node:assert/strict'
import { getQuotes } from '../utils/yahoo.ts'

const chart = (symbol: string) => ({ chart: { result: [{ meta: { symbol, regularMarketPrice: 10, chartPreviousClose: 9 } }] } })

test('getQuotes never runs more than 6 Yahoo calls at once', async () => {
  const real = globalThis.fetch
  let inFlight = 0, peak = 0
  globalThis.fetch = (async (url: string) => {
    inFlight++; peak = Math.max(peak, inFlight)
    await new Promise(r => setTimeout(r, 5))
    inFlight--
    const sym = decodeURIComponent(String(url).split('/chart/')[1]!.split('?')[0]!)
    return new Response(JSON.stringify(chart(sym)))
  }) as any
  try {
    const symbols = Array.from({ length: 28 }, (_, i) => `S${i}`)
    const quotes = await getQuotes(symbols)
    assert.equal(quotes.length, 28)
    assert.ok(peak <= 6, `peak ${peak}`)
  } finally { globalThis.fetch = real }
})

test('getQuotes retries once and throws when every quote fails', async () => {
  const real = globalThis.fetch
  let calls = 0
  globalThis.fetch = (async () => { calls++; return new Response('', { status: 429, statusText: 'Too Many' }) }) as any
  try {
    await assert.rejects(getQuotes(['A', 'B']), /no quotes/)
    assert.equal(calls, 4)
  } finally { globalThis.fetch = real }
})

test('a quote keeps the requested symbol when Yahoo answers with an alias', async () => {
  const real = globalThis.fetch
  globalThis.fetch = (async () => new Response(JSON.stringify(chart('EUR=X')))) as any
  try {
    const [quote] = await getQuotes(['USDEUR=X'])
    assert.equal(quote!.symbol, 'USDEUR=X')
  } finally { globalThis.fetch = real }
})
