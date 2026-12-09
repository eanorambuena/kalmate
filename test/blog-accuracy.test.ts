import { readFileSync } from 'node:fs'
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf-8')
const kalman = read('utils/kalman.ts')

describe('blog financial accuracy', () => {
  for (const lang of ['En', 'Es']) {
    const indicators = read(`components/blog/understanding-market-indicators/${lang}.vue`)

    it(`${lang}: Kalman post describes the local-trend filter the node runs`, () => {
      assert.ok(kalman.includes('local linear trend'))
      assert.doesNotMatch(indicators, /Schwartz|sigmaChi/)
      for (const q of ['0.05', '0.005', '0.0005']) assert.ok(indicators.includes(q), `preset ${q} missing`)
    })

    it(`${lang}: sample prices are not presented as real AAPL data`, () => {
      assert.doesNotMatch(indicators, /real closing prices|semana típica/)
    })

    it(`${lang}: MACD is defined as EMA(12) - EMA(26) with a 9-period signal`, () => {
      assert.match(indicators, /EMA\(12\) − EMA\(26\)/)
      assert.match(indicators, /9/)
    })

    it(`${lang}: z-score reference copy is descriptive, not cheap/expensive`, () => {
      const ref = read(`components/blog/pipeline-nodes-reference/${lang}.vue`)
      assert.doesNotMatch(ref, /is cheap|está barato/)
    })

    it(`${lang}: portfolio post does not treat a yield index as a holding or promise protection`, () => {
      const post = read(`components/blog/build-diversified-portfolio/${lang}.vue`)
      assert.doesNotMatch(post, /US 10Y Bond<|meaningful downside protection|protección considerable|Limit crypto|Limita las criptomonedas/)
    })
  }
})
