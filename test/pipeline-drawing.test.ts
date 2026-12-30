import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { signalKind, signalPath } from '../utils/pipeline/signal.ts'
import { mountainFromLines } from '../utils/pipeline/mountainLines.ts'
import { flowOrder } from '../utils/pipeline/order.ts'
import { templates } from '../utils/pipeline/templates.ts'
import { nodeDefinitions } from '../utils/pipeline/nodeDefinitions.ts'

describe('signal on the wires', () => {
  it('a raw price shakes, a smoothed series is calm and the rest is plain', () => {
    assert.equal(signalKind('priceSeries'), 'raw')
    assert.equal(signalKind('smoothed'), 'calm')
    assert.equal(signalKind('symbol'), 'plain')
    assert.equal(signalKind(null), 'plain')
  })

  it('only names ports that exist', () => {
    const ports = new Set(nodeDefinitions.flatMap(d => d.outputs.map(o => o.id)))
    for (const port of ['priceSeries', 'candleSeries', 'smaSeries', 'emaSeries', 'smoothed', 'forecastSeries', 'fairValueSeries']) {
      assert.ok(ports.has(port), port)
    }
  })

  it('starts and ends exactly on the ports, and draws nothing special when plain or too short', () => {
    const path = signalPath('raw', { x: 10, y: 20 }, { x: 300, y: 80 })!
    assert.ok(path.startsWith('M10.0 20.0L'))
    assert.ok(path.endsWith('L300.0 80.0'))
    assert.equal(signalPath('plain', { x: 0, y: 0 }, { x: 300, y: 0 }), null)
    assert.equal(signalPath('raw', { x: 0, y: 0 }, { x: 20, y: 0 }), null)
  })

  it('a raw wire turns far more often than a calm one', () => {
    const turns = (d: string) => {
      const ys = [...d.matchAll(/ (-?[\d.]+)/g)].map(m => Number(m[1]))
      return ys.slice(2).filter((y, i) => Math.sign(y - ys[i + 1]!) !== Math.sign(ys[i + 1]! - ys[i]!)).length
    }
    const from = { x: 0, y: 0 }
    const to = { x: 400, y: 0 }
    assert.ok(turns(signalPath('raw', from, to)!) > 5 * turns(signalPath('calm', from, to)!))
  })
})

describe('chart as a mountain', () => {
  const day = (i: number) => 1_700_000_000_000 + i * 86_400_000
  const line = (key: string, value: (i: number) => number, unit = 'price', n = 40) =>
    ({ key, label: key, unit, points: Array.from({ length: n }, (_, i) => ({ timestamp: day(i), value: value(i) })) })
  const price = line('price', i => 100 + i + (i % 2 ? 2 : -2))
  const trend = line('trend', i => 100 + i)

  it('reads a price and its calmer trend in any order', () => {
    assert.equal(mountainFromLines([price, trend])!.trend.key, 'trend')
    assert.equal(mountainFromLines([trend, price])!.trend.key, 'trend')
    assert.equal(mountainFromLines([price, trend])!.prices.length, 40)
  })

  it('stays a line chart for one line, other units, unrelated prices or a forecast band', () => {
    assert.equal(mountainFromLines([price]), null)
    assert.equal(mountainFromLines([price, line('rsi', () => 50, 'index')]), null)
    assert.equal(mountainFromLines([price, line('other', i => 900 + i)]), null)
    assert.equal(mountainFromLines([price, { ...trend, points: trend.points.map(p => ({ ...p, lower: 1 })) }]), null)
    assert.equal(mountainFromLines([price, line('short', i => 100 + i, 'price', 5)]), null)
  })
})

describe('order of the phone list', () => {
  const order = (ids: string[], pairs: [string, string][]) =>
    flowOrder(ids.map(id => ({ id })), pairs.map(([source, target]) => ({ source, target }))).map(n => n.id)

  it('reads from the source to the chart', () => {
    const { plan } = templates.find(t => t.id === 'price-and-trend')!
    const ids = plan.nodes.map((n, i) => `${n.type}-${i}`)
    assert.deepEqual(
      order(ids, plan.edges.map(e => [ids[e.source]!, ids[e.target]!])),
      ['symbolInput-0', 'priceFeed-1', 'kalmanFilter-3', 'chartOutput-2'],
    )
  })

  it('keeps each chain together and never drops or repeats a node', () => {
    assert.deepEqual(order(['a', 'b', 'a2', 'b2', 'chart'], [['a', 'a2'], ['b', 'b2'], ['a2', 'chart'], ['b2', 'chart']]), ['a', 'a2', 'b', 'b2', 'chart'])
    assert.deepEqual(order(['x', 'y', 'z'], [['x', 'y'], ['y', 'x']]), ['z', 'x', 'y'])
  })
})
