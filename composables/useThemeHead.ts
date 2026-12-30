import { PALETTE } from '../utils/palette'

/** Puts the chosen theme on <html> and follows the system one. Called once by app.vue and error.vue. */
export function useThemeHead() {
  const { choice, systemNight } = useTheme()
  const picked = computed(() => (choice.value === 'day' || choice.value === 'night' ? choice.value : null))

  useHead(() => ({
    htmlAttrs: picked.value ? { 'data-theme': picked.value } : {},
    meta: picked.value
      ? [{ key: 'theme-color', name: 'theme-color', content: PALETTE[picked.value].sky }]
      : [
          { key: 'theme-color', name: 'theme-color', media: '(prefers-color-scheme: light)', content: PALETTE.day.sky },
          { key: 'theme-color-night', name: 'theme-color', media: '(prefers-color-scheme: dark)', content: PALETTE.night.sky },
        ],
  }))

  let media: MediaQueryList | undefined
  const follow = () => { systemNight.value = Boolean(media?.matches) }
  onMounted(() => {
    media = window.matchMedia('(prefers-color-scheme: dark)')
    follow()
    media.addEventListener('change', follow)
  })
  onBeforeUnmount(() => media?.removeEventListener('change', follow))
}
