import { test } from 'node:test'
import assert from 'node:assert/strict'
import { snapshotGraph } from '../utils/pipeline/snapshot.ts'

test('snapshotGraph copies nodes that structuredClone rejects', () => {
  const node = { id: 'a-1', type: 'custom', position: { x: 1, y: 2 }, zIndex: 10, data: { ticker: 'AAPL', label: 'Symbol 1' }, handleBounds: { fn: () => 0 }, events: { click: () => {} } }
  assert.throws(() => structuredClone(node))
  const snap = snapshotGraph([node], [{ id: 'e1', source: 'a-1', target: 'b-2', sourceHandle: 's', targetHandle: 't', sourceNode: node }])
  assert.deepEqual(snap.nodes, [{ id: 'a-1', type: 'custom', position: { x: 1, y: 2 }, zIndex: 10, data: { ticker: 'AAPL', label: 'Symbol 1' } }])
  assert.deepEqual(snap.edges, [{ id: 'e1', source: 'a-1', target: 'b-2', sourceHandle: 's', targetHandle: 't' }])
})

test('snapshotGraph is detached from the live graph', () => {
  const node = { id: 'a', type: 'custom', position: { x: 0, y: 0 }, data: { ticker: 'AAPL' } }
  const snap = snapshotGraph([node], [])
  node.data.ticker = 'MSFT'
  node.position.x = 99
  assert.equal(snap.nodes[0].data.ticker, 'AAPL')
  assert.equal(snap.nodes[0].position.x, 0)
})

test('snapshotGraph drops run results and survives cyclic data', () => {
  const data: any = { ticker: 'AAPL', result: { series: [NaN, 1] } }
  const cyclic: any = { id: 'c', position: { x: 0, y: 0 } }
  cyclic.data = { self: cyclic }
  const snap = snapshotGraph([{ id: 'a', position: { x: 0, y: 0 }, data }, cyclic], [])
  assert.deepEqual(snap.nodes[0].data, { ticker: 'AAPL' })
  assert.deepEqual(snap.nodes[1], { id: 'c', position: { x: 0, y: 0 } })
})
