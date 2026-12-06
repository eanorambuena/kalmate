// Writes the TypeScript locale files as plain JSON (.i18n-lint/<code>.json) so eslint-plugin-vue-i18n can read them.
// Run by `pnpm lint:i18n`; the output directory is git-ignored.
import fs from 'node:fs'
import en from '../i18n/locales/en.ts'
import es from '../i18n/locales/es.ts'
import pt from '../i18n/locales/pt.ts'

fs.mkdirSync('.i18n-lint', { recursive: true })
for (const [code, messages] of Object.entries({ en, es, pt })) {
  fs.writeFileSync(`.i18n-lint/${code}.json`, JSON.stringify(messages, null, 2))
}
