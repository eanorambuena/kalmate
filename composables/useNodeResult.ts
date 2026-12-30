import { nodeDefinitions } from '../utils/pipeline/nodeDefinitions.ts'
import { formatValue as formatValueIn } from '../utils/pipeline/values.ts'
import { fmtFixed, intlLocale } from '../utils/format.ts'

type Tone = 'text-ink' | 'text-up' | 'text-down'
const GREEN = 'text-up'
const RED = 'text-down'

/** Percent values are green when positive and red when negative. */
function toneFor(unit: string | undefined, raw: unknown): Tone {
  if (unit !== 'percent' || typeof raw !== 'number' || !Number.isFinite(raw)) return 'text-ink'
  if (raw > 0) return GREEN
  if (raw < 0) return RED
  return 'text-ink'
}

type Line = { text: string; cls: string }

/** What a node shows after a run: its main value, an alert state and up to three short lines. */
export function useNodeResult(data: () => Record<string, any>) {
  const { t, locale } = useI18n()
  const engineError = useEngineError()
  /** Values shown to the person follow the app language (separators, grouping). */
  const formatValue = (v: any, unit?: string) => formatValueIn(v, unit, intlLocale(locale.value))

  const def = computed(() => nodeDefinitions.find(n => n.type === data().type) || nodeDefinitions[0]!)
  const result = computed<any>(() => data().result)
  const error = computed(() => (result.value?.error ? engineError(result.value) : ''))

  const headline = computed<{ text: string; cls: string } | null>(() => {
    const r = result.value
    if (!r || r.error) return null
    if (def.value.type === 'display') {
      if (r.text == null) return null
      const shown = typeof r.value === 'number' && r.unit !== 'text' ? formatValue(r.value, r.unit) : String(r.text)
      return { text: shown, cls: toneFor(r.unit, r.value) }
    }
    if (def.value.type === 'alertOutput') {
      return r.value == null ? null : { text: formatValue(r.value), cls: 'text-ink' }
    }
    const p = def.value.primary
    if (!p || !(p.key in r)) return null
    const unit: string = r.unit ?? p.unit
    return { text: formatValue(r[p.key], unit), cls: toneFor(unit, r[p.key]) }
  })

  const alert = computed(() => {
    const r = result.value
    if (!r || r.error || def.value.type !== 'alertOutput') return null
    return { triggered: r.triggered === true }
  })

  /** Small text under the headline, by node type. */
  const extras = computed<Line[]>(() => {
    const r = result.value
    if (!r || r.error) return []
    switch (def.value.type) {
      case 'forecastNode': {
        const out: Line[] = []
        if (typeof r.verdictCode === 'string' && r.verdictCode) {
          const p = r.verdictParams ?? {}
          out.push({
            text: t(`node.verdict.${r.verdictCode}`, { ...p, pct: fmtFixed(p.pct, locale.value, 1) }),
            cls: (r.verdictCode === 'beat' ? GREEN : 'text-warn') + ' line-clamp-2',
          })
        }
        if (typeof r.n === 'number' && r.n >= 4 && typeof r.hitRate === 'number') {
          out.push({ text: t('node.hitRate', { pct: Math.round(r.hitRate * 100), n: r.n }), cls: 'text-mute' })
        }
        return out
      }
      case 'newsOutput':
        return (Array.isArray(r.headlines) ? r.headlines : [])
          .slice(0, 3)
          .map((h: string) => ({ text: h, cls: 'text-soft truncate' }))
      case 'compareReference':
        return r.labelCode ? [{ text: t(`node.reference.${r.labelCode}`), cls: 'text-soft truncate' }] : []
      case 'fairValue': {
        const parts: string[] = []
        if (r.fairValue != null) parts.push(t('node.fairValue', { v: formatValue(r.fairValue, 'price') }))
        if (r.pe != null) {
          const v = formatValue(r.pe, 'ratio')
          parts.push(r.medianPe != null ? t('node.peVsMedian', { v, m: formatValue(r.medianPe, 'ratio') }) : t('node.pe', { v }))
        }
        return parts.length ? [{ text: parts.join(' · '), cls: 'text-soft line-clamp-2' }] : []
      }
      case 'kalmanFilter':
        if (r.signal === 1) return [{ text: t('kalman.below'), cls: 'text-soft' }]
        if (r.signal === -1) return [{ text: t('kalman.above'), cls: 'text-soft' }]
        return []
      default:
        return []
    }
  })

  return { def, result, error, headline, alert, extras }
}
