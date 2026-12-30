/**
 * Layered auto-layout for plan graphs: each node goes in the column of its
 * longest path from a source, and nodes in a column stack with room for
 * their estimated height, so they never overlap. A column that a longer wire
 * jumps over starts lower, so the wire passes above its nodes, not behind them.
 */
export interface LayoutEdge { source: number; target: number }

export const LAYOUT_COLUMN_GAP = 350
export const LAYOUT_ROW_GAP = 40
const PASSING_WIRE = 170

export function layoutPlan(
  count: number,
  edges: LayoutEdge[],
  heightOf: (index: number) => number,
  origin = { x: 80, y: 80 },
): { x: number; y: number }[] {
  const depth = new Array(count).fill(0)
  const valid = edges.filter(e => e.source !== e.target && e.source >= 0 && e.target >= 0 && e.source < count && e.target < count)
  // Bounded relaxation: at most `count` passes, so cycles cannot loop forever.
  for (let pass = 0; pass < count; pass++) {
    let changed = false
    for (const e of valid) {
      if (depth[e.target] < depth[e.source] + 1 && depth[e.source] + 1 < count) {
        depth[e.target] = depth[e.source] + 1
        changed = true
      }
    }
    if (!changed) break
  }
  const columnY = new Map<number, number>()
  for (const e of valid) {
    for (let d = depth[e.source] + 1; d < depth[e.target]; d++) columnY.set(d, origin.y + PASSING_WIRE)
  }
  return depth.map((d, i) => {
    const y = columnY.get(d) ?? origin.y
    columnY.set(d, y + heightOf(i) + LAYOUT_ROW_GAP)
    return { x: origin.x + d * LAYOUT_COLUMN_GAP, y }
  })
}
