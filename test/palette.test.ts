import { readFileSync } from 'node:fs'
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { PALETTE, paletteColor, type Theme } from '../utils/palette.ts'

const css = readFileSync(new URL('../assets/css/main.css', import.meta.url), 'utf-8')
const rgb = (hex: string) => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16))
const luminance = (hex: string) => {
  const [r, g, b] = rgb(hex).map(v => { const c = v / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4 })
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!
}
const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi! + 0.05) / (lo! + 0.05)
}
/** Variables declared in the rule that starts at `selector`. */
function vars(selector: string): Record<string, string> {
  const start = css.indexOf(selector)
  assert.ok(start >= 0, selector)
  const block = css.slice(css.indexOf('{', start), css.indexOf('}', start))
  return Object.fromEntries([...block.matchAll(/--c-([\w-]+): ([\d ]+);/g)].map(m => [m[1]!, m[2]!]))
}

describe('palette', () => {
  it('main.css and the canvas palette hold the same colors', () => {
    const rules: [string, Theme][] = [[':root {', 'day'], [":root:not([data-theme='day']) {", 'night'], [":root[data-theme='night'] {", 'night']]
    for (const [selector, theme] of rules) {
      const declared = vars(selector)
      assert.ok(Object.keys(declared).length >= 17)
      for (const [name, value] of Object.entries(declared)) {
        assert.equal(rgb(PALETTE[theme][name as keyof typeof PALETTE.day]).join(' '), value, `${theme} ${name}`)
      }
    }
  })

  it('text is readable on every surface in both themes', () => {
    for (const theme of ['day', 'night'] as const) {
      const p = PALETTE[theme]
      for (const text of ['ink', 'soft', 'mute', 'accent', 'up', 'down', 'warn'] as const) {
        for (const surface of ['sky', 'panel', 'raised'] as const) {
          assert.ok(contrast(p[text], p[surface]) >= 4.5, `${theme} ${text} on ${surface}: ${contrast(p[text], p[surface]).toFixed(2)}`)
        }
      }
      assert.ok(contrast(p.primary, p.onprimary) >= 4.5)
      for (const s of ['s1', 's2', 's3', 's4', 's5', 's6'] as const) assert.ok(contrast(p[s], p.panel) >= 3, `${theme} ${s}`)
    }
  })

  it('writes alpha as a hex suffix', () => {
    assert.equal(paletteColor('day', 'ink'), '#12302F')
    assert.equal(paletteColor('day', 'ink', 0.5), '#12302F80')
  })
})
