# Plan: full internationalization (en / es)

Goal: every user-visible text in Kalmate shows in the visitor's language (English, Spanish),
and CI stops new hardcoded text from coming back.

Tooling: `@nuxtjs/i18n` (already installed, `no_prefix`, cookie `kalmate-locale`).
Text that lives in `.ts` files (node definitions, engine errors) is translated in the UI by key;
the English text in code stays as the fallback and as what the AI planner reads.

## Shape: one base PR, then parallel branches (not stacked)

```
main ── PR A (foundation) ──┬── PR B  pipeline nodes + editor   (Sonnet)
                            ├── PR C  engine + server messages  (Sonnet)
                            ├── PR D  pages, legal, formats, SEO (Sonnet)
                            └── PR E  blog articles              (Sonnet)
                                          └── PR F  lock-down + browser sweep (me, after B–E merge)
```

- **Why not stacked:** B–E touch different files, so each branches from `main` after A merges
  and merges on its own. Stacking would make a review delay in one block the rest.
- **Why A first:** A splits each locale into one file per namespace (`i18n/locales/<lang>/<ns>.ts`).
  Without it all four PRs would edit the same three big files and conflict on every merge.
- **Parallelism:** B, C, D and E each run as one subagent in its own git worktree, all 4 at once.
  They all use Sonnet because each needs real translation quality and some refactoring.
  Haiku is not used: the small items (error page, footer) are folded into D, not split off.
  Each PR gets the 2 reviewers from `CLAUDE.md`.

## Ownership (which files each PR may touch)

| PR | Locale namespaces | Code |
|----|-------------------|------|
| B | `nodes`, `editor`, `node`, `ai`, `saver`, `pro`, `tutorial`, `chart` | `utils/pipeline/nodeDefinitions.ts`, `templates.ts`, `components/pipeline/**`, `pages/terminal/pipeline.vue` |
| C | `engine` | `utils/pipeline/runner.ts`, `llm.ts`, `composables/useAIPipeline.ts`, `server/api/**` messages |
| D | `legal`, `common`, `footer`, `about`, `contact`, `pricing`, `portfolio`, `alerts`, `chile`, page `*.ts` for SEO | `pages/*.vue` (not blog), `pages/terminal/*.vue` (not pipeline), `components/*.vue`, `error.vue`, `composables/useCurrency.ts`, `utils/pipeline/values.ts` (formats only) |
| E | `blog` | `pages/blog/**`, new `components/blog/**` |
| F | — | `test/i18n-baseline.json` → empty, `scripts/i18n-scan.ts` |

`package.json` (test list) is the only file shared by everyone: each PR appends one test path, so a merge
conflict there is a one-line fix.

## Master checklist

### PR A — foundation (`feat/i18n-foundation`)
- [x] Split `i18n/locales/{en,es}.ts` into one file per namespace
- [x] Empty `nodes`, `engine`, `legal` namespaces ready for B, C and D
- [x] `scripts/i18n-scan.ts`: lists text written straight into `.vue` templates
- [x] `test/i18n.test.ts`: es has exactly the English keys, same `{placeholders}`, no empty strings
- [x] Ratchet test: no file may gain hardcoded text (`test/i18n-baseline.json`)
- [x] This plan
- [ ] `pnpm test` + build green, 2 reviewers, merge

### PR B — pipeline nodes and editor (`feat/i18n-pipeline`)
- [ ] Composable `useNodeText()`: label, description, port and field names, option labels by node type, with English fallback
- [ ] Keys `nodes.<type>.{label,description,inputs.<id>,outputs.<id>,fields.<key>,options.<value>}` for every node in `nodeDefinitions.ts`
- [ ] Sidebar, node cards, settings panel and Pro modal use it
- [ ] Template names and descriptions (`templates.ts`)
- [ ] `CustomNode.vue` alert states ("Triggered", "Watching", "To")
- [ ] `PipelineEditor.vue`, `PipelineAI.vue`, `PipelineSaver.vue`, `ProModal.vue` leftovers; pipeline page example
- [ ] Currency names via `Intl.DisplayNames(locale, { type: 'currency' })`
- [ ] Chart dates in `PipelineChart.vue` follow the locale
- [ ] Test: every node type, port and option has a key in all 3 languages
- [ ] Lower these files in `test/i18n-baseline.json` to 0

### PR C — engine and server messages (`feat/i18n-engine`)
- [ ] Runner errors carry a `code` plus `params` (English `message` kept as fallback)
- [ ] UI shows `t('engine.<code>', params)` in node status and toasts
- [ ] `useAIPipeline.ts` and `/api/generate-pipeline` errors: codes, not sentences
- [ ] Other API errors shown to users (`kalman`, `rss`) mapped the same way
- [ ] Test: every code the runner can produce has a key in all 3 languages

### PR D — pages, legal, formats, SEO (`feat/i18n-pages`)
- [ ] `privacy`, `terms`, `disclaimer`: content in `legal.*` keys, properly translated
- [ ] `about`, `contact`, `pricing`, `error.vue`, `AppFooter`, `AlertForm`, `PortfolioTable`, `ChileIndicators`, `screener`, `stock/[symbol]` leftovers
- [ ] `useHead`/`useSeoMeta` titles and descriptions translated on every page
- [ ] Number and date formats follow the locale (`toLocaleString()` without a fixed `'en-US'` where it is display text)
- [ ] Lower these files in `test/i18n-baseline.json` to 0

### PR E — blog (`feat/i18n-blog`)
- [ ] Each article body lives in `components/blog/<slug>/{En,Es,Pt}.vue`; the page picks one by locale
- [ ] Blog index cards, titles and SEO meta per language
- [ ] Node names in articles match the names shown in the editor (from PR B keys)
- [ ] Scanner skips `components/blog/**` (it is already per-language content); pages drop to 0

### PR F — lock-down (`feat/i18n-lockdown`, after B–E merge)
- [ ] `test/i18n-baseline.json` is `{}`, so any new hardcoded text fails CI
- [ ] Playwright sweep of every page in es: screenshot, flag leftover English words
- [ ] Fix whatever the sweep finds
- [ ] Scanner also catches literal `:placeholder="'...'"` bindings, single-quoted attributes and `label=` props (review of #11)
- [x] SEO: `<html lang>`, `og:locale` and `og:locale:alternate` per language (`composables/useLocaleSeoHead.ts`, used by `app.vue` and `error.vue`)
- [x] SEO decision: **no `hreflang`**. With `strategy: 'no_prefix'` every language is served from the same URL (the choice is a cookie),
  and `hreflang` alternates must point to distinct URLs. Emitting the same URL for en and es would be misleading to crawlers.
  Revisit only if the strategy changes to `prefix` (then add alternates with `x-default`).
- [x] 404 page: translated title and message, `<html lang>` set (the error page replaces `app.vue`, so it calls the same composable)
- [x] Language switcher reflects the active locale on SSR and hydration (`:selected` on each option)
- [x] `SearchBar` blur/close timer is cleared on unmount, refocus and selection
- [x] Chart legend labels from the runner ("Price Feed 2 · Price Series") are translated by `displayLabel`; toolbar "Updated" time and portfolio share counts use the locale formats
- [x] Unit tests for `displayLabel`, `currencyName`, `formatBlogDate` and the format utils; e2e sweep of landing, market, pricing, pipeline and 404 in es
- [ ] AI planner: node labels it generates follow the visitor's language (review of #11)
- [ ] Production check on kalmate.pages.dev after deploy

## Rules for every PR
- Conventional Commits, `pnpm` only, `pnpm test` + `pnpm build` green before push.
- Translations are natural Spanish (neutral, Latin American), not word-for-word.
- Only `en` and `es` are supported. Portuguese was removed (`feat(i18n)!: drop Portuguese locale`); a stale `kalmate-locale=pt` cookie falls back to `en`.
- Brand and tickers stay as they are (Kalmate, AAPL, Kalman); "Pipeline" stays as a product word.
- No buy/sell advice wording in any language (see `AGENTS.md`).
