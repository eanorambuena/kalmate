# End-to-end coverage map

The browser suite lives in `e2e/` (Playwright, Chromium). This page is the contract that keeps it
**mutually exclusive and collectively exhaustive** (MECE):

- **Exclusive:** every user flow is owned by exactly one test. A flow id is the text before the first colon
  in the test title (`test('portfolio.add: ...')`). No id appears twice anywhere in `e2e/`.
- **Exhaustive:** every flow of the app appears in a table below, and every test appears in a table below.
  A flow with no test, a test with no row, or a row pointing at the wrong file fails `pnpm test`
  (`test/e2e-coverage.test.ts`).

When you add a page, component or API route with a user-visible flow, add a row here and a test with the same
id in the spec file of that area, in the same commit. Setup steps that merely reach a state (for example
loading a template before testing Run) do not make a flow "covered twice"; the owner is the test whose title
names the flow.

## What is not tested here

- **Pure logic** (pipeline engine, indicators, Kalman filter, rate limits, caches, Yahoo parsing, i18n key
  parity) stays in the unit tests under `test/`. E2E only proves the wiring a user can see.
- **Translation wording.** `i18n.page-sweep` renders the key pages in es and compares them with the locale
  files (so a leftover English string fails), but it does not judge translation quality. `billing.locales` runs the payment flow in es using test ids, so
  it checks behaviour, not wording.
- **Real data.** Yahoo, mindicador, news and Groq are never contacted. `e2e/support/mock.ts` answers every
  `/api/*` request from fixtures and aborts every third-party host, so the suite is deterministic and offline.

## Running it

```bash
pnpm test:e2e               # behaviour flows (project "e2e")
pnpm test:visual            # screenshots against the committed baselines (project "visual")
pnpm test:visual:update     # rewrite the baselines on purpose, then review the image diff in the PR
```

The config starts `pnpm dev --port 3205` unless a server is already listening (set `E2E_PORT` or `E2E_SERVER` to
change that). Browsers come from `PLAYWRIGHT_BROWSERS_PATH`; install them with `pnpm exec playwright install
chromium` where they are missing. Traces are off.

## Flows (behaviour)

Selectors: billing specs use roles and `data-testid` only, so translations cannot break them. Other specs use the
English UI text, because the suite runs in English.

### Market overview

| Flow | Owning spec | What the test proves |
| --- | --- | --- |
| `market.overview` | `e2e/market.spec.ts` | indices, category tables, Chile indicators and news render from quotes |
| `market.open-stock` | `e2e/market.spec.ts` | clicking a ticker in a market table opens its stock page |
| `market.hydration-en` | `e2e/market.spec.ts` | the terminal hydrates in English without mismatch warnings |
| `market.hydration-es` | `e2e/market.spec.ts` | the terminal hydrates in Spanish without mismatch warnings |

### Stock page

| Flow | Owning spec | What the test proves |
| --- | --- | --- |
| `stock.quote-chart` | `e2e/stock.spec.ts` | quote details and the candlestick chart render |
| `stock.range` | `e2e/stock.spec.ts` | switching the range refetches history with the matching interval |
| `stock.kalman` | `e2e/stock.spec.ts` | the Kalman analysis section renders for the symbol |
| `stock.unavailable` | `e2e/stock.spec.ts` | a failing quote shows the data-unavailable message |
| `stock.fundamentals` | `e2e/stock.spec.ts` | the SEC fundamentals panel and the symbol news feed render for the stock |
| `stock.fundamentals-missing` | `e2e/stock.spec.ts` | a 404 from fundamentals hides the panel without an error |

### Search

| Flow | Owning spec | What the test proves |
| --- | --- | --- |
| `search.pick-result` | `e2e/search.spec.ts` | typing in the header search lists matches and picking one opens the stock |
| `search.no-results` | `e2e/search.spec.ts` | an unknown query shows the empty message |
| `search.blur-error` | `e2e/search.spec.ts` | leaving the search box raises no uncaught error |
| `search.keyboard` | `e2e/search.spec.ts` | arrow keys move the highlighted result (wrapping) and Enter opens it |
| `search.keyboard-escape` | `e2e/search.spec.ts` | Escape closes the results and Enter with no highlight picks the first |

### Screener

| Flow | Owning spec | What the test proves |
| --- | --- | --- |
| `screener.initial` | `e2e/screener.spec.ts` | opening the screener runs the default query and lists results |
| `screener.presets` | `e2e/screener.spec.ts` | a preset button re-runs the screen with its query and sort |
| `screener.filters` | `e2e/screener.spec.ts` | custom price range, sort and order are sent when pressing SCREEN |
| `screener.open-stock` | `e2e/screener.spec.ts` | a result row links to its stock page |
| `screener.url` | `e2e/screener.spec.ts` | filters in the URL seed the screen, and Enter plus a reload keep them |
| `screener.url-reset` | `e2e/screener.spec.ts` | removing a filter chip or resetting clears the matching URL params |
| `screener.sort` | `e2e/screener.spec.ts` | a column header sorts the request and sets aria-sort |
| `screener.empty` | `e2e/screener.spec.ts` | no matches shows the empty state with a hint and a reset action |
| `screener.mobile` | `e2e/screener.spec.ts` | at phone width the page does not overflow and the table scrolls in its box |
| `screener.clear` | `e2e/screener.spec.ts` | clearing the search box stays empty and the URL keeps an empty q |
| `screener.whitespace` | `e2e/screener.spec.ts` | a trailing space stays in the input and does not trigger a new request |

### Portfolio

| Flow | Owning spec | What the test proves |
| --- | --- | --- |
| `portfolio.empty` | `e2e/portfolio.spec.ts` | with no holdings the table invites adding one |
| `portfolio.summary` | `e2e/portfolio.spec.ts` | holdings show live price, P&L per row and the portfolio summary |
| `portfolio.add` | `e2e/portfolio.spec.ts` | filling the form adds a position through the API |
| `portfolio.validation` | `e2e/portfolio.spec.ts` | submitting an incomplete form shows an error and sends nothing |
| `portfolio.remove` | `e2e/portfolio.spec.ts` | deleting a position asks to confirm, then removes it |
| `portfolio.symbol-suggest` | `e2e/portfolio.spec.ts` | typing a symbol suggests matches that fill the field |

### Alerts

| Flow | Owning spec | What the test proves |
| --- | --- | --- |
| `alerts.create` | `e2e/alerts.spec.ts` | filling the form creates an alert |
| `alerts.validation` | `e2e/alerts.spec.ts` | an incomplete form shows an error and creates nothing |
| `alerts.delete` | `e2e/alerts.spec.ts` | deleting an alert asks to confirm, then removes it |
| `alerts.rearm` | `e2e/alerts.spec.ts` | a triggered alert can be re-armed |

### Accounts

Portfolio and alerts are per account. The mock starts signed in as `e2e-user`; the auth specs change that.

| Flow | Owning spec | What the test proves |
| --- | --- | --- |
| `auth.login` | `e2e/auth.spec.ts` | a wrong password shows one error, the right one opens the portfolio with the account shown in the header |
| `auth.register` | `e2e/auth.spec.ts` | creating an account from the login page signs the visitor in |
| `auth.gate` | `e2e/auth.spec.ts` | signed out, portfolio and alerts show a sign-in prompt and make no data calls |
| `auth.sign-out` | `e2e/auth.spec.ts` | the header sign-out ends the session and the portfolio asks to sign in again |
| `auth.plan-locked` | `e2e/auth.spec.ts` | on a signed-in free account, activating Pro on the pricing page does not upgrade it (the header shows FREE) |

### Pipeline editor and AI panel

| Flow | Owning spec | What the test proves |
| --- | --- | --- |
| `pipeline.empty-state` | `e2e/pipeline.spec.ts` | an empty canvas offers starter templates and the AI entry point |
| `pipeline.tutorial` | `e2e/pipeline.spec.ts` | first visit shows the tutorial, which walks through its steps and stays dismissed |
| `pipeline.search-nodes` | `e2e/pipeline.spec.ts` | the sidebar search filters the node list |
| `pipeline.add-node-sidebar` | `e2e/pipeline.spec.ts` | clicking a node in the desktop sidebar adds it to the canvas |
| `pipeline.add-node-drawer` | `e2e/pipeline.spec.ts` | on a phone the Nodes button opens a drawer that closes after adding |
| `pipeline.connect` | `e2e/pipeline.spec.ts` | dragging from an output handle to an input handle creates an edge |
| `pipeline.template-load` | `e2e/pipeline.spec.ts` | a template builds its nodes and connections |
| `pipeline.run-chart` | `e2e/pipeline.spec.ts` | running a pipeline fetches prices and draws the chart |
| `pipeline.delete-node` | `e2e/pipeline.spec.ts` | selecting a node and pressing Backspace removes it |
| `pipeline.clear-all` | `e2e/pipeline.spec.ts` | Clear All asks for confirmation and empties the canvas |
| `pipeline.autosave` | `e2e/pipeline.spec.ts` | the canvas survives a reload |
| `pipeline.ai-generate` | `e2e/pipeline.spec.ts` | describing a pipeline calls the AI endpoint and builds the returned plan |
| `pipeline.ai-fallback` | `e2e/pipeline.spec.ts` | when the AI endpoint fails the local generator still builds a pipeline |
| `pipeline.ai-invalid` | `e2e/pipeline.spec.ts` | a query that describes nothing is rejected without touching the canvas |
| `pipeline.plan-replace-undo` | `e2e/pipeline.spec.ts` | Replace swaps the canvas for the new plan and Undo restores the old one |
| `pipeline.plan-add` | `e2e/pipeline.spec.ts` | "Add next to it" keeps the current nodes and appends the new plan |
| `pipeline.plan-cancel` | `e2e/pipeline.spec.ts` | cancelling the Replace/Add choice leaves the canvas unchanged |
| `pipeline.save-load` | `e2e/pipeline.spec.ts` | a named pipeline can be saved, cleared away and loaded back |
| `pipeline.saver-rename` | `e2e/pipeline.spec.ts` | a saved pipeline can be renamed |
| `pipeline.saver-delete` | `e2e/pipeline.spec.ts` | a saved pipeline can be deleted from the list |
| `pipeline.saver-touch` | `e2e/pipeline.spec.ts` | on a 390px screen the saved-pipeline rename and delete buttons work without hovering |
| `pipeline.saver-keyboard` | `e2e/pipeline.spec.ts` | the saved-pipeline row buttons are reachable with Tab and visible on focus |
| `pipeline.undo` | `e2e/pipeline.spec.ts` | Ctrl+Z restores a node removed with Backspace |
| `pipeline.i18n-legend` | `e2e/pipeline.spec.ts` | in Spanish the chart legend names the rebased output |
| `pipeline.canvas-controls` | `e2e/pipeline.spec.ts` | zoom, fit, lock and tutorial buttons have accessible names |
| `pipeline.saver-download` | `e2e/pipeline.spec.ts` | a saved pipeline downloads as a .pipeline.json file |

### Billing: pricing, payment steps and the Pro gate

| Flow | Owning spec | What the test proves |
| --- | --- | --- |
| `billing.plans-view` | `e2e/billing.spec.ts` | a new visitor is on the Free plan and can start an upgrade |
| `billing.upgrade-steps` | `e2e/billing.spec.ts` | plans, then payment methods, then activation, then Pro is current |
| `billing.back-buttons` | `e2e/billing.spec.ts` | Back steps from activation to methods and from methods to plans |
| `billing.plan-persists` | `e2e/billing.spec.ts` | the Pro plan is stored and survives a reload, unlocking the editor |
| `billing.plan-badge-reload` | `e2e/billing.spec.ts` | the pricing page still marks Pro as the current plan after a reload |
| `billing.downgrade` | `e2e/billing.spec.ts` | choosing Free drops Pro and relocks the Pro nodes in the editor |
| `billing.node-gated` | `e2e/billing.spec.ts` | a Free user clicking a Pro node in the sidebar sees the Pro modal and gets no node |
| `billing.node-gated-drawer` | `e2e/billing.spec.ts` | the Pro gate also holds in the phone node drawer |
| `billing.template-gated` | `e2e/billing.spec.ts` | a Free user choosing a Pro template sees the Pro modal and gets no nodes |
| `billing.ai-gated` | `e2e/billing.spec.ts` | an AI plan with Pro nodes opens the Pro modal and adds nothing |
| `billing.modal-close` | `e2e/billing.spec.ts` | the Pro modal closes with its close button and with Escape |
| `billing.modal-to-pricing` | `e2e/billing.spec.ts` | the Pro modal upgrade button leads to the pricing page |
| `billing.unlock-after-upgrade` | `e2e/billing.spec.ts` | upgrading unlocks Pro nodes, Pro templates and AI plans, also after a reload |
| `billing.locales` | `e2e/billing.spec.ts` | the whole upgrade flow behaves the same in Spanish |
| `billing.activate-buda` | `e2e/billing.spec.ts` | paying with Buda activates Pro |
| `billing.activate-mach` | `e2e/billing.spec.ts` | paying with MACH activates Pro |
| `billing.activate-github` | `e2e/billing.spec.ts` | paying with GitHub Sponsors activates Pro |
| `billing.saved-load-gated` | `e2e/billing.spec.ts` | a Free user loading a saved pipeline with Pro nodes sees the Pro modal |
| `billing.import-gated` | `e2e/billing.spec.ts` | a Free user importing a JSON pipeline with Pro nodes sees the Pro modal |
| `billing.import-size-cap` | `e2e/billing.spec.ts` | a file over 1 MB is refused with an error |
| `billing.runner-gated` | `e2e/billing.spec.ts` | after a downgrade the Pro nodes on the canvas fail with proRequired instead of running |
| `billing.legacy-pro` | `e2e/billing.spec.ts` | a localStorage-only Pro user (no cookie) is Pro without hydration warnings |
| `billing.cookie-precedence` | `e2e/billing.spec.ts` | the plan cookie wins over a stale localStorage value, without hydration warnings |
| `billing.cross-tab` | `e2e/billing.spec.ts` | activating Pro in one tab unlocks the editor open in another |
| `billing.modal-fits-phone` | `e2e/billing.spec.ts` | at 390px the Pro modal and its buttons stay inside the viewport |

### Landing page

| Flow | Owning spec | What the test proves |
| --- | --- | --- |
| `landing.sections` | `e2e/landing.spec.ts` | the landing page shows the hero, features and blog teasers |
| `landing.cta` | `e2e/landing.spec.ts` | the hero buttons lead to the pipeline editor, the terminal, the blog and a sample stock |

### Blog

| Flow | Owning spec | What the test proves |
| --- | --- | --- |
| `blog.index` | `e2e/blog.spec.ts` | the blog lists every post with a link to it |
| `blog.post` | `e2e/blog.spec.ts` | opening a post from the index shows the article |

### Static and legal pages

| Flow | Owning spec | What the test proves |
| --- | --- | --- |
| `static.about` | `e2e/static.spec.ts` | the About page renders its story and sections |
| `static.contact` | `e2e/static.spec.ts` | the Contact page lists the email and GitHub channels |
| `static.terms` | `e2e/static.spec.ts` | the Terms of Service page renders its numbered sections |
| `static.privacy` | `e2e/static.spec.ts` | the Privacy Policy page renders |
| `static.disclaimer` | `e2e/static.spec.ts` | the Disclaimer page renders and carries the not-advice notice |

### Navigation and footer

| Flow | Owning spec | What the test proves |
| --- | --- | --- |
| `nav.desktop` | `e2e/navigation.spec.ts` | the header links navigate between the terminal sections and mark the active one |
| `nav.home-link` | `e2e/navigation.spec.ts` | the KALMATE logo returns to the landing page |
| `nav.keyboard` | `e2e/navigation.spec.ts` | number keys jump between sections and ? opens the shortcuts help |
| `nav.mobile-tabs` | `e2e/navigation.spec.ts` | at 390px the bottom tab bar navigates and the desktop nav is hidden |
| `nav.mobile-menu` | `e2e/navigation.spec.ts` | the hamburger opens a slide-out with every link and the language switcher |
| `footer.links` | `e2e/navigation.spec.ts` | the footer links reach the info and legal pages |
| `footer.currency` | `e2e/navigation.spec.ts` | the CLP/USD toggle changes how prices are formatted and is remembered |
| `footer.fintual-modal` | `e2e/navigation.spec.ts` | the Fintual referral button opens and closes its modal |

### Language switching

| Flow | Owning spec | What the test proves |
| --- | --- | --- |
| `i18n.switch-cookie` | `e2e/i18n.spec.ts` | choosing a language sets <html lang>, stores the cookie and survives a reload |
| `i18n.switcher-reload-value` | `e2e/i18n.spec.ts` | after a reload the switcher shows the active language |
| `i18n.detect-browser` | `e2e/i18n.spec.ts` | a first visit with an unsupported browser locale (fr-FR) falls back to en |
| `i18n.stale-cookie` | `e2e/i18n.spec.ts` | a leftover `kalmate-locale=pt` cookie falls back to en |
| `i18n.page-sweep` | `e2e/i18n.spec.ts` | landing, market, pricing and pipeline render translated text in es with the right <html lang> |
| `i18n.seo-locale` | `e2e/i18n.spec.ts` | og:locale follows the language, the others are alternates, and no hreflang is emitted |
| `i18n.no-english` | `e2e/i18n.spec.ts` | no known English wording shows on any page (404 and the shortcuts help included) in es |
| `i18n.forecast-verdict` | `e2e/i18n.spec.ts` | a run forecast node shows its verdict translated in es |

### Error page

| Flow | Owning spec | What the test proves |
| --- | --- | --- |
| `error.404` | `e2e/errors.spec.ts` | an unknown URL shows the 404 page with a way back to the terminal |
| `error.404-locale` | `e2e/errors.spec.ts` | the 404 page is translated and sets <html lang> and the title |

## Visual regression (own category)

One screenshot per screen and viewport (desktop 1280x800 and phone 390x844), never two for the same pair.
Data is mocked, the wall clock is frozen with `page.clock.setFixedTime`, animations and dev overlays are
disabled (`e2e/support/visual.css`), live regions (`role="status"`) are masked, and the tolerance is
`maxDiffPixelRatio: 0.01`. Baselines are Linux Chromium images in `e2e/__screenshots__/visual.spec.ts/`.
Behaviour assertions do not belong in `visual.spec.ts`, and screenshots do not belong in the other specs.

| Screenshot | Owning spec | Screen |
| --- | --- | --- |
| `visual.landing.desktop` | `e2e/visual.spec.ts` | landing page |
| `visual.market.desktop` | `e2e/visual.spec.ts` | market overview |
| `visual.stock.desktop` | `e2e/visual.spec.ts` | stock page |
| `visual.screener.desktop` | `e2e/visual.spec.ts` | screener |
| `visual.pipeline.desktop` | `e2e/visual.spec.ts` | pipeline editor with a template and its chart |
| `visual.pricing.desktop` | `e2e/visual.spec.ts` | pricing plans |
| `visual.pricing-methods.desktop` | `e2e/visual.spec.ts` | payment methods step |
| `visual.pricing-activate.desktop` | `e2e/visual.spec.ts` | payment activation step |
| `visual.pro-modal.desktop` | `e2e/visual.spec.ts` | Pro modal opened from a locked node |
| `visual.landing.mobile` | `e2e/visual.spec.ts` | landing page |
| `visual.market.mobile` | `e2e/visual.spec.ts` | market overview |
| `visual.stock.mobile` | `e2e/visual.spec.ts` | stock page |
| `visual.screener.mobile` | `e2e/visual.spec.ts` | screener |
| `visual.pipeline.mobile` | `e2e/visual.spec.ts` | pipeline editor with a template and its chart |
| `visual.pricing.mobile` | `e2e/visual.spec.ts` | pricing plans |
| `visual.pricing-methods.mobile` | `e2e/visual.spec.ts` | payment methods step |
| `visual.pricing-activate.mobile` | `e2e/visual.spec.ts` | payment activation step |
| `visual.pro-modal.mobile` | `e2e/visual.spec.ts` | Pro modal opened from a locked node |

## Known product bugs the suite pins down

Tests marked `test.fail` document a bug that exists today. They pass while the bug is present and start failing
the moment it is fixed, which is the signal to delete the `test.fail` line.

None at the moment. The two earlier ones (the language switcher showing EN after a reload, and the `SearchBar`
blur handler calling `setTimeout` from the template) are fixed, so their `test.fail` markers and the
`ignoredPageErrors` tolerance are gone (the unused option is removed from the fixtures).

## Pro activation today

Pro is activated on the honor system through `utils/billing/checkout.ts` (`honorProvider`); nothing verifies a
payment. The plan lives in the `kalmate-plan` cookie (the SSR source of truth) and is mirrored to `localStorage`;
users with only the old `localStorage` value are migrated when no cookie exists. See `server/utils/entitlements.ts`
for what a real provider needs.

## Determinism rules

- Cold dev server: `e2e/support/global-setup.ts` visits every route twice (API mocked) before the first test, and
  `open()`/`settle()` wait for network idle, a mounted Vue app and `isHydrating === false` before any interaction.
- Fonts: visual tests inject the bundled DejaVu Sans / Sans Mono (`e2e/fixtures/fonts`, free license in
  `LICENSE-DejaVu.txt`) for every element, and register them under the name the chart canvas asks for, so the
  baselines do not depend on the machine's fonts.
- Waiting: no fixed sleeps in the visual spec; waits are state based (`expect.poll`, locators, `document.fonts`).
