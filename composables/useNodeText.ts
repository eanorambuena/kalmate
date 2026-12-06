import { nodeDefinitions, currencies } from '../utils/pipeline/nodeDefinitions.ts'
import { nodeKey, defaultLabelParts, legendLabelParts } from '../utils/pipeline/nodeText.ts'

/** Translated node text by node type, falling back to the English definition. */
export function useNodeText() {
  const { t, te, locale } = useI18n()

  const tr = (key: string, fallback: string) => (te(key) ? t(key) : fallback)
  const find = (type: string) => nodeDefinitions.find(d => d.type === type)

  const label = (type: string) => tr(nodeKey.label(type), find(type)?.label ?? type)
  const description = (type: string) => tr(nodeKey.description(type), find(type)?.description ?? '')
  const input = (type: string, id: string, fallback = id) =>
    tr(nodeKey.input(type, id), find(type)?.inputs.find(p => p.id === id)?.label ?? fallback)
  const output = (type: string, id: string, fallback = id) =>
    tr(nodeKey.output(type, id), find(type)?.outputs.find(p => p.id === id)?.label ?? fallback)
  const field = (type: string, key: string) =>
    tr(nodeKey.field(type, key), find(type)?.params?.find(p => p.key === key)?.label ?? key)
  const option = (type: string, value: string, fallback: string) => tr(nodeKey.option(type, value), fallback)

  /**
   * Display text for a node's stored label. Defaults like "Price Feed 2" are
   * stored in English so saved pipelines keep working; show the translated name
   * with the same counter. Labels the user typed are shown untouched.
   */
  function displayLabel(stored: string): string {
    const legend = legendLabelParts(stored, nodeDefinitions)
    if (legend) {
      const node = legend.n ? `${label(legend.type)} ${legend.n}` : label(legend.type)
      return `${node} · ${output(legend.type, legend.portId)}`
    }
    const parts = defaultLabelParts(stored, nodeDefinitions)
    if (!parts) return stored
    return parts.n ? `${label(parts.type)} ${parts.n}` : label(parts.type)
  }

  /** Currency name in the current language, e.g. "peso chileno". */
  function currencyName(code: string): string {
    const fallback = currencies.find(c => c.code === code)?.name ?? code
    try {
      return new Intl.DisplayNames([locale.value], { type: 'currency' }).of(code) ?? fallback
    } catch {
      return fallback
    }
  }

  return { label, description, input, output, field, option, displayLabel, currencyName }
}
