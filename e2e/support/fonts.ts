import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import type { Page } from '@playwright/test'

// Visual baselines must not depend on which fonts the machine has. The tests force the bundled DejaVu
// faces (e2e/fixtures/fonts, Bitstream Vera license, see LICENSE-DejaVu.txt) for every element, and also
// register them under the names the lightweight-charts canvas asks for, since canvas text ignores CSS.

const FONT_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'fixtures', 'fonts')

function face(family: string, file: string, weight: number): string {
  const data = readFileSync(path.join(FONT_DIR, file)).toString('base64')
  return `@font-face{font-family:'${family}';font-weight:${weight};font-style:normal;src:url(data:font/woff2;base64,${data}) format('woff2');}`
}

let cached: string | null = null

export function fontCss(): string {
  if (cached) return cached
  const faces = [
    face('E2E Sans', 'DejaVuSans.woff2', 400),
    face('E2E Sans', 'DejaVuSans-Bold.woff2', 700),
    face('E2E Mono', 'DejaVuSansMono.woff2', 400),
    face('E2E Mono', 'DejaVuSansMono-Bold.woff2', 700),
    // First names in the lightweight-charts default stack that exist on Linux.
    face('Trebuchet MS', 'DejaVuSans.woff2', 400),
    face('Trebuchet MS', 'DejaVuSans-Bold.woff2', 700),
  ]
  cached = `${faces.join('')}
*, *::before, *::after { font-family: 'E2E Sans', sans-serif !important; font-synthesis: none; }
.font-mono, [class~="font-mono"], code, pre, kbd, samp { font-family: 'E2E Mono', monospace !important; }
`
  return cached
}

/** Installs the fonts before any page script runs, and starts loading them right away. */
export async function forceBundledFonts(page: Page) {
  await page.addInitScript((css) => {
    const install = () => {
      if (document.querySelector('style[data-e2e-fonts]')) return
      const style = document.createElement('style')
      style.setAttribute('data-e2e-fonts', '')
      style.textContent = css
      document.documentElement.appendChild(style)
    }
    // The root element may not exist yet when the init script runs (about:blank, early navigation).
    if (document.documentElement) install()
    else new MutationObserver((_, obs) => { if (document.documentElement) { obs.disconnect(); install() } }).observe(document, { childList: true })
    for (const spec of ['400 12px "E2E Sans"', '700 12px "E2E Sans"', '400 12px "E2E Mono"', '700 12px "E2E Mono"', '400 12px "Trebuchet MS"', '700 12px "Trebuchet MS"']) {
      void document.fonts.load(spec)
    }
  }, fontCss())
}
