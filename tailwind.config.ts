import type { Config } from 'tailwindcss'

/** Theme token from assets/css/main.css; the value changes between day and night. */
const token = (name: string) => `rgb(var(--c-${name}) / <alpha-value>)`

const SYSTEM = ['system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'Helvetica Neue', 'Arial', 'sans-serif']

export default <Config>{
  content: [
    './components/**/*.{vue,js,ts}',
    './layouts/**/*.vue',
    './pages/**/*.vue',
    './app.vue',
    './error.vue',
    './plugins/**/*.{js,ts}',
  ],
  theme: {
    extend: {
      colors: {
        // Sky: everything above ground. Changes between day and night.
        sky: token('sky'),
        panel: token('panel'),
        raised: token('raised'),
        line: token('line'),
        ink: token('ink'),
        soft: token('soft'),
        mute: token('mute'),
        accent: token('accent'),
        ridge: token('ridge'),
        primary: token('primary'),
        onprimary: token('onprimary'),
        up: token('up'),
        down: token('down'),
        warn: token('warn'),
        // Earth: the mountain, its strata and the seismograph below. The same by day and by night.
        earth: {
          DEFAULT: '#552611',
          1: '#E28C50',
          2: '#CD7541',
          3: '#B26036',
          4: '#954C2B',
          5: '#783A20',
          seam: '#84492B',
          band: '#C9713D',
        },
        deep: '#2A1209',
        cream: '#FBEDE6',
        dust: '#EBC9B6',
        glow: '#FFC79E',
        earthup: '#9BE3D2',
        earthdown: '#FFC09A',
      },
      fontFamily: {
        display: ['Red Hat Display', ...SYSTEM],
        sans: ['Red Hat Text', ...SYSTEM],
        // Figures use the text face with tabular numbers instead of a separate monospace face.
        mono: [['Red Hat Text', ...SYSTEM].join(', '), { fontFeatureSettings: '"tnum"' }],
      },
      fontSize: {
        xs: ['0.8125rem', { lineHeight: '1.125rem' }],
        sm: ['0.9375rem', { lineHeight: '1.375rem' }],
      },
    },
  },
}
