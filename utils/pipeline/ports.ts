import type { NodeDefinition } from './types'

/** One connectable port on the canvas, for the keyboard Connect panel. */
export interface PortRef {
  nodeId: string
  /** Node type, for translated labels. */
  type: string
  /** Stored node label, e.g. "Price Feed 2". */
  label: string
  portId: string
  /** Default English port label, used as a fallback by the translator. */
  portLabel: string
}

interface CanvasNode { id: string; data?: Record<string, any>; type?: string }

/**
 * Outputs and inputs of every node on the canvas, in canvas order, so the editor can offer
 * "connect this output to that input" without dragging. Weighted Average lists one input per weight slot.
 */
export function listPorts(nodes: CanvasNode[], defs: NodeDefinition[]): { outputs: PortRef[]; inputs: PortRef[] } {
  const outputs: PortRef[] = []
  const inputs: PortRef[] = []
  for (const n of nodes) {
    const type = n.data?.type ?? n.type ?? ''
    const def = defs.find(d => d.type === type)
    if (!def) continue
    const label = String(n.data?.label ?? def.label)
    for (const out of def.outputs) outputs.push({ nodeId: n.id, type, label, portId: out.id, portLabel: out.label })
    if (def.dynamicInputs) {
      const slots = Array.isArray(n.data?.weights) ? n.data!.weights.length : def.inputs.length
      for (let i = 0; i < slots; i++) inputs.push({ nodeId: n.id, type, label, portId: `in${i}`, portLabel: `Input ${i + 1}` })
    } else {
      for (const inp of def.inputs) inputs.push({ nodeId: n.id, type, label, portId: inp.id, portLabel: inp.label })
    }
  }
  return { outputs, inputs }
}

/** Stable value for a <select> option. */
export const portKey = (p: Pick<PortRef, 'nodeId' | 'portId'>) => `${p.nodeId}::${p.portId}`
