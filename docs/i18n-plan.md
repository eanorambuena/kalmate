# Plan: full internationalization (en / es / pt)

Goal: every user-visible text in Kalmate shows in the visitor's language (English, Spanish, Portuguese),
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
                            ├── PR G  Playwright e2e + visual suite (Sonnet, test files only)
                                          └── PR F  lock-down + browser sweep (me, after B–E and G merge)
```

### Merge order (checked against main bc73e15)
1. #12 C → 2. #13 B → 3. E (blog) → 4. D (pages) → 5. G (e2e) → 6. H (plans) → 7. F.
H waits for B, C and D because it edits `PipelineEditor.vue`, `runner.ts` and `pricing.vue`.
A trial merge of C + B + E on main passes 562 tests; the only conflict is the `package.json`
test list (one line, expected). D must be rebased on main first (it was branched from the
pre-squash foundation commit).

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
| G | — | `e2e/**`, `playwright.config.ts`, `.github/workflows/e2e.yml`, `docs/e2e-coverage.md` |
| F | — | `test/i18n-baseline.json` → empty, `scripts/i18n-scan.ts` |

`package.json` (test list) is the only file shared by everyone: each PR appends one test path, so a merge
conflict there is a one-line fix.

## Master checklist

### PR A — foundation (`feat/i18n-foundation`)
- [x] Split `i18n/locales/{en,es,pt}.ts` into one file per namespace
- [x] Empty `nodes`, `engine`, `legal` namespaces ready for B, C and D
- [x] `scripts/i18n-scan.ts`: lists text written straight into `.vue` templates
- [x] `test/i18n.test.ts`: es/pt have exactly the English keys, same `{placeholders}`, no empty strings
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
- [ ] Playwright sweep of every page in es and pt: screenshot, flag leftover English words
- [ ] Fix whatever the sweep finds
- [ ] Scanner also catches literal `:placeholder="'...'"` bindings, single-quoted attributes and `label=` props (review of #11)
- [ ] SEO: `hreflang` alternates and `og:locale` per language (review of #11)
- [ ] AI planner: node labels it generates follow the visitor's language (review of #11)
- [ ] Production check on kalmate.pages.dev after deploy

### PR G — Playwright (`test/e2e-suite`)
- [ ] `@playwright/test` config, `pnpm test:e2e`, `test:visual`, `test:visual:update`
- [ ] `docs/e2e-coverage.md`: MECE map flow → spec; unit test enforces every flow has exactly one spec
- [ ] Visual snapshots of the main flows at 1280 and 390
- [ ] CI workflow `e2e.yml`

### PR H — plans and entitlements (`feat/entitlements`, after B, C, D merge; before F)
Today the plan is read straight from `localStorage('kalmate-plan')` in two places (editor reads it once on
mount, pricing writes it), there is no single source of truth, and only some entry points check Pro.
- [ ] `utils/billing/plans.ts`: plan ids (`free`, `pro`), features per plan, `isProNode(type)`, `canUse(plan, feature)` — pure, tested, ids never derived from translated text
- [ ] `composables/usePlan.ts`: one shared `useState` store, reactive, loads/saves the storage key in one place, syncs across tabs (`storage` event), SSR-safe
- [ ] Every gate uses the store: sidebar, templates, AI plans, **loading a saved pipeline**, pasting/importing, and the runner itself (a Pro node on the free plan fails with code `engine.proRequired` instead of running)
- [ ] `utils/billing/checkout.ts`: pricing steps (plans → methods → activate) as a small state machine with a `PaymentProvider` interface; today's manual method is one provider, so a real one (Stripe, Mercado Pago…) plugs in later without touching pages
- [ ] Server: `server/utils/entitlements.ts` with `getEntitlements(event)` used by Pro-only endpoints; returns the client-claimed plan for now, documented as the place to verify a real subscription
- [ ] `data-testid` on every billing control; unit tests for gates and state machine; e2e billing specs in G pass

### Gaps found in self-review (owner)
- [ ] D touched `pages/terminal/pipeline.vue` (owned by B) → reverted in D
- [ ] `components/KalmanAnalysis.vue` edited by both C and D → D keeps text-only edits
- [ ] Chart legend labels and forecast verdict text come from the runner, still English (B left it) → F
- [ ] Chart legend does not re-render on locale switch (review of #13) → F
- [ ] Long es/pt currency names and "PROCESAMIENTO" header may truncate in nodes (review of #13) → F, checked by visual tests
- [ ] Uncoded 500 errors show "HTTP 5xx"; `aiInvalidPlan` reason untranslated (review of #12) → fixed in C
- [ ] AlertForm toasts → D
- [ ] es/pt Playwright sweep runs inside G's suite once all PRs merge → F
- [ ] `package.json` test list: switch to a glob in F so later PRs stop conflicting

## Reviewers for every PR
Two domain reviewers from `CLAUDE.md` plus the QA reviewer (regressions, runs the tests, checks
that everything added is tested and that e2e specs are MECE). Merge only when all three approve.

## Rules for every PR
- Conventional Commits, `pnpm` only, `pnpm test` + `pnpm build` green before push.
- Translations are natural Spanish (neutral, Latin American) and Brazilian Portuguese, not word-for-word.
- Brand and tickers stay as they are (Kalmate, AAPL, Kalman); "Pipeline" stays as a product word.
- No buy/sell advice wording in any language (see `AGENTS.md`).
