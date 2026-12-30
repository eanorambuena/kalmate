import { paletteColor, type ColorName, type Theme } from '../utils/palette'

/**
 * Day or night. Without a choice the system setting decides (CSS handles that on the server render);
 * a choice is kept in a cookie so the first paint already has it.
 */
export function useTheme() {
  const choice = useCookie<Theme | null>('kalmate-theme', { maxAge: 60 * 60 * 24 * 365, sameSite: 'lax', default: () => null })
  const systemNight = useState('system-night', () => false)
  const theme = computed<Theme>(() => (choice.value === 'day' || choice.value === 'night' ? choice.value : systemNight.value ? 'night' : 'day'))

  function toggle() {
    choice.value = theme.value === 'night' ? 'day' : 'night'
  }
  /** Concrete color for a canvas, for the theme on screen. */
  const color = (name: ColorName, alpha = 1) => paletteColor(theme.value, name, alpha)

  return { theme, choice, systemNight, toggle, color }
}
