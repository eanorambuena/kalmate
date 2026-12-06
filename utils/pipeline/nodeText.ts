import type { NodeDefinition } from './types.ts'

/**
 * Locale keys for node text. The English text in nodeDefinitions.ts stays the
 * fallback (and is what the AI planner reads); the UI looks these keys up first.
 */
export const nodeKey = {
  label: (type: string) => `nodes.${type}.label`,
  description: (type: string) => `nodes.${type}.description`,
  input: (type: string, id: string) => `nodes.${type}.inputs.${id}`,
  output: (type: string, id: string) => `nodes.${type}.outputs.${id}`,
  field: (type: string, key: string) => `nodes.${type}.fields.${key}`,
  option: (type: string, value: string) => `nodes.${type}.options.${value}`,
}

/** Options shown as-is in every language (symbols, periods like "1Y") need no key. */
export function optionNeedsKey(o: { value: string; label: string }): boolean {
  if (o.value === 'ALL') return true
  return o.label !== o.value && /\p{L}/u.test(o.label)
}

/** Every key a node definition needs in each language. */
export function requiredNodeKeys(def: NodeDefinition): string[] {
  const keys = [nodeKey.label(def.type), nodeKey.description(def.type)]
  for (const p of def.inputs) keys.push(nodeKey.input(def.type, p.id))
  for (const p of def.outputs) keys.push(nodeKey.output(def.type, p.id))
  for (const p of def.params ?? []) {
    keys.push(nodeKey.field(def.type, p.key))
    for (const o of p.options ?? []) if (optionNeedsKey(o)) keys.push(nodeKey.option(def.type, o.value))
  }
  return keys
}

/**
 * New nodes get a stored label such as "Price Feed 2". When the stored label is
 * still that default (English name plus counter), return the type and counter so
 * the UI can show the translated name. Labels the user typed return null.
 */
export function defaultLabelParts(stored: string, defs: NodeDefinition[]): { type: string; n: string } | null {
  for (const d of defs) {
    if (stored === d.label) return { type: d.type, n: '' }
    if (stored.startsWith(d.label + ' ') && /^\d+$/.test(stored.slice(d.label.length + 1))) {
      return { type: d.type, n: stored.slice(d.label.length + 1) }
    }
  }
  return null
}

/**
 * Legend labels from the runner look like "Price Feed 2 · Price Series": the stored node label,
 * a separator and the English output port name. Returns the node type and port id so the UI can
 * translate both halves, or null when the text is not of that form (for example a label the user typed).
 */
export function legendLabelParts(stored: string, defs: NodeDefinition[]): { type: string; n: string; portId: string } | null {
  const i = stored.lastIndexOf(' · ')
  if (i < 0) return null
  const node = defaultLabelParts(stored.slice(0, i), defs)
  if (!node) return null
  const port = defs.find(d => d.type === node.type)?.outputs.find(o => o.label === stored.slice(i + 3))
  return port ? { ...node, portId: port.id } : null
}
