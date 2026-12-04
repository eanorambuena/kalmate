/**
 * Plain copy of the editor graph for Undo. Vue Flow nodes carry internal
 * fields (functions, DOM refs, reactive proxies) that structuredClone rejects,
 * so keep only the fields needed to rebuild the graph.
 */
export interface GraphSnapshot { nodes: any[]; edges: any[] }

const NODE_KEYS = ['id', 'type', 'position', 'zIndex', 'data'] as const
const EDGE_KEYS = ['id', 'source', 'target', 'sourceHandle', 'targetHandle', 'type', 'animated', 'style', 'data'] as const

function plain(value: unknown): any {
  if (value === undefined) return undefined
  return JSON.parse(JSON.stringify(value, (_k, v) => (typeof v === 'function' ? undefined : v)))
}

function pick(obj: any, keys: readonly string[]): any {
  const out: any = {}
  for (const k of keys) {
    if (obj?.[k] === undefined) continue
    // `result` is recomputed by the runner after Undo, and its series can be large or hold NaN.
    const value = k === 'data' && obj[k] && typeof obj[k] === 'object' ? { ...obj[k], result: undefined } : obj[k]
    try { out[k] = plain(value) } catch { /* skip fields that cannot be serialised, e.g. cycles */ }
  }
  return out
}

export function snapshotGraph(nodes: any[], edges: any[]): GraphSnapshot {
  return { nodes: nodes.map(n => pick(n, NODE_KEYS)), edges: edges.map(e => pick(e, EDGE_KEYS)) }
}
