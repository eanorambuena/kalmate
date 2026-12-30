import type { GraphEdge, GraphNode } from './graph.ts'

/**
 * Nodes in the order the data flows, so a list reads top to bottom: each node comes after everything it
 * receives from, right below its last source when it can. Nodes caught in a loop go last.
 */
export function flowOrder<N extends GraphNode>(nodes: N[], edges: GraphEdge[]): N[] {
  const byId = new Map(nodes.map(n => [n.id, n]))
  const waiting = new Map(nodes.map(n => [n.id, new Set(edges.filter(e => e.target === n.id && byId.has(e.source) && e.source !== n.id).map(e => e.source))]))
  const ordered: N[] = []

  const place = (node: N) => {
    waiting.delete(node.id)
    ordered.push(node)
    // Everything this node unblocks follows it, so a chain stays together.
    for (const next of nodes) {
      const sources = waiting.get(next.id)
      if (sources?.delete(node.id) && sources.size === 0) place(next)
    }
  }
  for (const node of nodes) if (waiting.get(node.id)?.size === 0) place(node)
  return [...ordered, ...nodes.filter(n => waiting.has(n.id))]
}
