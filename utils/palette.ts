/**
 * Colors for charts drawn on a canvas, which cannot read the CSS variables in assets/css/main.css.
 * The first group repeats those variables (test/palette.test.ts keeps both in step); the second is for chart series.
 */
export type Theme = 'day' | 'night'

export const PALETTE = {
  day: {
    sky: '#FCEFEB', panel: '#FFFAF8', raised: '#F8E4DD', line: '#ECD3CB',
    ink: '#12302F', soft: '#2C4846', mute: '#4D6462', accent: '#943E14',
    primary: '#12302F', onprimary: '#FCEFEB', up: '#0A675D', down: '#A92A1C', warn: '#834C00',
    'grid-fine': '#F8E1DB', 'grid-bold': '#F1CFC6', far: '#F0C4B0', ridge: '#C9713D',
    s1: '#12302F', s2: '#B4541F', s3: '#0A675D', s4: '#7A3E6B', s5: '#8A5200', s6: '#2F5F8A',
  },
  night: {
    sky: '#0C2426', panel: '#143335', raised: '#1D4243', line: '#2B4E4D',
    ink: '#F2EFE9', soft: '#D6DEDA', mute: '#AFC3BF', accent: '#FFC79E',
    primary: '#F2EFE9', onprimary: '#0C2426', up: '#8ADBC9', down: '#FFB183', warn: '#FFD27A',
    'grid-fine': '#112D2F', 'grid-bold': '#19393B', far: '#21494A', ridge: '#FFC79E',
    s1: '#F2EFE9', s2: '#FFB183', s3: '#8ADBC9', s4: '#E3B3D6', s5: '#FFD27A', s6: '#A3CBEE',
  },
} as const

export type ColorName = keyof typeof PALETTE.day

/** `#RRGGBB`, or `#RRGGBBAA` when `alpha` (0 to 1) is given. */
export function paletteColor(theme: Theme, name: ColorName, alpha = 1): string {
  const hex = PALETTE[theme][name]
  return alpha >= 1 ? hex : hex + Math.round(Math.max(0, alpha) * 255).toString(16).padStart(2, '0')
}
