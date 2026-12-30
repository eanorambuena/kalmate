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
  files (so a leftover English string fails), but it does not judge translation quality.
- **Real data.** Yahoo, mindicador, news and Groq are never contacted. `e2e/support/mock.ts` answers every
  `/api/*` request from fixtures and aborts every third-party host, so the suite is deterministic and offline.

## Running it

```bash
pnpm test:e2e               # behaviour flows (project "e2e")
pnpm test:visual            # screenshots against the committed baselines (project "visual")
pnpm test:visual:update     # rewrite the baselines on purpose, then review the image diff before committing
```

The config starts `pnpm dev --port 3205` unless a server is already listening (set `E2E_PORT` or `E2E_SERVER` to
change that). Browsers come from `PLAYWRIGHT_BROWSERS_PATH`; install them with `pnpm exec playwright install
chromium` where they are missing. Traces are off.

## Flows (behaviour)

Selectors: billing specs use roles and `data-testid` only, so translations cannot break them. Other specs use the
English UI text, because the suite runs in English.

### Theme

| Flow | Owning spec | What the test proves |
| --- | --- | --- |
| `theme.toggle` | `e2e/theme.spec.ts` | the button switches between night and day and the choice survives a reload |
| `theme.system` | `e2e/theme.spec.ts` | without a choice the page follows the system setting |

### Market overview

| Flow | Owning spec | What the test proves |
| --- | --- | --- |
| `market.overview` | `e2e/market.spec.ts` | the index mountain, category tables, Chile indicators and news render from quotes |
| `market.chile-retry` | `e2e/market.spec.ts` | a failed Chile indicators load offers a retry that recovers |
| `market.open-stock` | `e2e/market.spec.ts` | clicking a ticker in a market table opens its stock page |
| `market.hydration-en` | `e2e/market.spec.ts` | the terminal hydrates in English without mismatch warnings |
| `market.hydration-es` | `e2e/market.spec.ts` | the terminal hydrates in Spanish without mismatch warnings |

### Stock page

| Flow | Owning spec | What the test proves |
| --- | --- | --- |
| `stock.quote-chart` | `e2e/stock.spec.ts` | quote details and the candlestick chart render |
| `stock.range` | `e2e/stock.spec.ts` | switching the range refetches history with the matching interval |
| `stock.kalman` | `e2e/stock.spec.ts` | the Kalman analysis section renders for the symbol |
| `stock.kalman-pipeline` | `e2e/stock.spec.ts` | the Kalman panel explains itself in plain words and links to the pipeline editor |
| `stock.kalman-short-history` | `e2e/stock.spec.ts` | a 422 from the Kalman API shows the not-enough-data message |
| `stock.unavailable` | `e2e/stock.spec.ts` | a failing quote shows the data-unavailable message |
| `stock.invalid-symbol` | `e2e/stock.spec.ts` | a malformed symbol shows the unavailable message without calling the API |
| `stock.fundamentals` | `e2e/stock.spec.ts` | the SEC fundamentals panel and the symbol news feed render for the stock |
| `stock.fundamentals-missing` | `e2e/stock.spec.ts` | a 404 from fundamentals hides the panel without an error |
| `help.stock` | `e2e/help.spec.ts` | the quote, Kalman and fundamentals "how to read it" hints open and explain the terms |
| `help.pages` | `e2e/help.spec.ts` | portfolio and alerts explain what the page is for |
| `help.mobile` | `e2e/help.spec.ts` | an opened hint fits a 375px screen without horizontal scroll |
| `help.blog-link` | `e2e/help.spec.ts` | a hint with a matching guide links to that blog post |
| `stock.currency` | `e2e/stock.spec.ts` | a Santiago listing shows its price in CLP |
| `stock.chart-legend` | `e2e/stock.spec.ts` | the chart legend, text summary and keyboard stepping show values in the quote currency |
| `stock.chart-touch` | `e2e/stock.spec.ts` | on a phone a vertical swipe over the charts scrolls the page instead of the chart |
| `stock.mountain-days` | `e2e/stock.spec.ts` | the horizon buttons and the arrow keys walk the mountain day by day |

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
| `screener.mobile` | `e2e/screener.spec.ts` | on a phone each stock is a two-line row that fits the screen, and the filters open on demand |
| `screener.clear` | `e2e/screener.spec.ts` | clearing the search box stays empty and the URL keeps an empty q |
| `screener.whitespace` | `e2e/screener.spec.ts` | a trailing space stays in the input and does not trigger a new request |

### Portfolio

| Flow | Owning spec | What the test proves |
| --- | --- | --- |
| `portfolio.empty` | `e2e/portfolio.spec.ts` | with no holdings the page invites adding one |
| `portfolio.summary` | `e2e/portfolio.spec.ts` | holdings show live price, P&L per row and the portfolio summary |
| `portfolio.add` | `e2e/portfolio.spec.ts` | filling the form adds a position through the API |
| `portfolio.validation` | `e2e/portfolio.spec.ts` | submitting an incomplete form shows an error and sends nothing |
| `portfolio.remove` | `e2e/portfolio.spec.ts` | deleting a position asks to confirm, then removes it |
| `portfolio.example` | `e2e/portfolio.spec.ts` | the empty state explains an example and can fill it into the form |
| `portfolio.symbol-suggest` | `e2e/portfolio.spec.ts` | typing a symbol suggests matches that fill the field |
| `portfolio.signed-out` | `e2e/portfolio.spec.ts` | without an account the page shows an example and links to sign in |

### Alerts

| Flow | Owning spec | What the test proves |
| --- | --- | --- |
| `alerts.create` | `e2e/alerts.spec.ts` | filling the form creates an alert |
| `alerts.validation` | `e2e/alerts.spec.ts` | an incomplete form shows an error and creates nothing |
| `alerts.notifications` | `e2e/alerts.spec.ts` | the page says alerts run only while the tab is open and offers browser notifications |
| `alerts.delete` | `e2e/alerts.spec.ts` | deleting an alert asks to confirm, then removes it |
| `alerts.rearm` | `e2e/alerts.spec.ts` | a triggered alert can be re-armed |
| `alerts.nearest` | `e2e/alerts.spec.ts` | the alert closest to its level leads the page, with how far the price still is |
| `alerts.signed-out` | `e2e/alerts.spec.ts` | without an account the page explains alerts with an example and links to sign in |

### Accounts

Portfolio and alerts are per account. The mock starts signed in as `e2e-user`; the auth specs change that.

| Flow | Owning spec | What the test proves |
| --- | --- | --- |
| `auth.login` | `e2e/auth.spec.ts` | a wrong password shows one error, the right one opens the portfolio with the account shown in the header |
| `auth.register` | `e2e/auth.spec.ts` | creating an account from the login page signs the visitor in |
| `auth.gate` | `e2e/auth.spec.ts` | signed out, portfolio and alerts show a sign-in prompt and make no data calls |
| `auth.sign-out` | `e2e/auth.spec.ts` | the header sign-out ends the session and the portfolio asks to sign in again |
| `auth.plan-locked` | `e2e/auth.spec.ts` | on a signed-in free account, pricing offers payment and does not grant Pro (the header shows FREE) |

### Pipeline editor and AI panel

| Flow | Owning spec | What the test proves |
| --- | --- | --- |
| `pipeline.empty-state` | `e2e/pipeline.spec.ts` | an empty canvas offers starter templates and the AI entry point |
| `pipeline.tutorial` | `e2e/pipeline.spec.ts` | first visit shows the tutorial, which walks through its steps and stays dismissed |
| `pipeline.search-nodes` | `e2e/pipeline.spec.ts` | the sidebar search filters the node list |
| `pipeline.add-node-sidebar` | `e2e/pipeline.spec.ts` | clicking a node in the desktop sidebar adds it to the canvas |
| `pipeline.add-node-drawer` | `e2e/pipeline.spec.ts` | on a phone the Node button opens a sheet that closes after adding |
| `pipeline.phone-list` | `e2e/pipeline.spec.ts` | a phone shows the pipeline as a list in data order, where sources can be changed, and can switch to the diagram |
| `pipeline.connect` | `e2e/pipeline.spec.ts` | dragging from an output handle to an input handle creates an edge |
| `pipeline.keyboard-connect` | `e2e/pipeline.spec.ts` | nodes are named for screen readers and the Connect panel links ports without a mouse |
| `pipeline.template-load` | `e2e/pipeline.spec.ts` | a template builds its nodes and connections |
| `pipeline.run-chart` | `e2e/pipeline.spec.ts` | running a pipeline fetches prices and draws the chart |
| `pipeline.delete-node` | `e2e/pipeline.spec.ts` | selecting a node and pressing Backspace removes it |
| `pipeline.clear-all` | `e2e/pipeline.spec.ts` | Clear All asks for confirmation and empties the canvas |
| `pipeline.autosave` | `e2e/pipeline.spec.ts` | the canvas survives a reload |
| `pipeline.ai-generate` | `e2e/pipeline.spec.ts` | describing a pipeline calls the AI endpoint and builds the returned plan |
| `pipeline.ai-fallback` | `e2e/pipeline.spec.ts` | when the AI endpoint fails the local generator still builds a pipeline |
| `pipeline.ai-invalid` | `e2e/pipeline.spec.ts` | a query that describes nothing is rejected without touching the canvas |
| `pipeline.ai-rate-limited` | `e2e/pipeline.spec.ts` | a 429 from the AI endpoint still builds a pipeline locally and says when AI is back |
| `pipeline.ai-quota` | `e2e/pipeline.spec.ts` | a 429 aiQuotaReached shows the daily-quota message with a link to the plans and adds no nodes |
| `pipeline.ai-example-keyboard` | `e2e/pipeline.spec.ts` | an example prompt builds a pipeline and Escape closes the panel back to its toggle |
| `pipeline.plan-replace-undo` | `e2e/pipeline.spec.ts` | Replace swaps the canvas for the new plan and Undo restores the old one |
| `pipeline.plan-add` | `e2e/pipeline.spec.ts` | "Add next to it" keeps the current nodes and appends the new plan |
| `pipeline.plan-cancel` | `e2e/pipeline.spec.ts` | cancelling the Replace/Add choice leaves the canvas unchanged |
| `pipeline-pro.template` | `e2e/pipeline-pro.spec.ts` | a Pro template is locked on Free, opens the Pro modal (which can be dismissed to keep using Free), and applies after paying |
| `pipeline-pro.ai` | `e2e/pipeline-pro.spec.ts` | an AI plan with a Pro node opens the Pro modal on Free and adds nothing |
| `pipeline-pro.load` | `e2e/pipeline-pro.spec.ts` | a saved pipeline with a Pro node opens the Pro modal on Free and does not load |
| `pipeline-pro.runner` | `e2e/pipeline-pro.spec.ts` | a Pro node is locked and refused after a real cancel downgrades the account |
| `pipeline.save-load` | `e2e/pipeline.spec.ts` | a named pipeline can be saved, cleared away and loaded back |
| `pipeline.saver-limit` | `e2e/pipeline.spec.ts` | Free keeps 3 saved pipelines; a 4th is refused with a link to the plans until one is deleted |
| `pipeline.saver-rename` | `e2e/pipeline.spec.ts` | a saved pipeline can be renamed |
| `pipeline.saver-delete` | `e2e/pipeline.spec.ts` | a saved pipeline can be deleted from the list |
| `pipeline.saver-touch` | `e2e/pipeline.spec.ts` | on a 390px screen the saved-pipeline rename and delete buttons work without hovering |
| `pipeline.saver-keyboard` | `e2e/pipeline.spec.ts` | the saved-pipeline row buttons are reachable with Tab and visible on focus |
| `pipeline.undo` | `e2e/pipeline.spec.ts` | Ctrl+Z restores a node removed with Backspace |
| `pipeline.i18n-legend` | `e2e/pipeline.spec.ts` | in Spanish the chart legend names the rebased output |
| `pipeline.reload-framed` | `e2e/pipeline.spec.ts` | a saved pipeline is shown whole after a reload |
| `pipeline.canvas-controls` | `e2e/pipeline.spec.ts` | zoom, fit, lock and tutorial buttons have accessible names |
| `pipeline.saver-download` | `e2e/pipeline.spec.ts` | a saved pipeline downloads as a .pipeline.json file |

### Billing: pricing, fake-provider checkout and cancel

| Flow | Owning spec | What the test proves |
| --- | --- | --- |
| `billing.signed-out-login` | `e2e/billing.spec.ts` | signed out, Get Pro goes to login and back to pricing after registering |
| `billing.checkout-paid` | `e2e/billing.spec.ts` | fake checkout, a paid webhook, /billing/return shows success and pricing shows Pro |
| `billing.pipeline-lock` | `e2e/billing.spec.ts` | the Forecast node is locked before paying and unlocked after; SMA, EMA and RSI are never locked |
| `billing.pricing-table` | `e2e/billing.spec.ts` | the comparison table lists the AI quota and saved-pipeline limits and makes no real-time or unlimited-runs claim |
| `billing.checkout-once` | `e2e/billing.spec.ts` | double-clicking Pay sends one checkout request |
| `billing.cancel-to-free` | `e2e/billing.spec.ts` | cancel with confirm downgrades to Free at once and shows the confirmation; double-click sends one cancel |
| `billing.logout` | `e2e/billing.spec.ts` | after logout pricing shows the signed-out state |
| `billing.safe-redirect` | `e2e/billing.spec.ts` | open-redirect attempts in ?redirect= stay on this site |

### Landing page

| Flow | Owning spec | What the test proves |
| --- | --- | --- |
| `landing.sections` | `e2e/landing.spec.ts` | the landing page shows the hero, features, plans, FAQ and blog teasers |
| `landing.cta` | `e2e/landing.spec.ts` | the primary CTA opens sign-up; secondary links lead to the terminal, pipelines and a sample stock |

### Blog

| Flow | Owning spec | What the test proves |
| --- | --- | --- |
| `blog.index` | `e2e/blog.spec.ts` | the blog lists every post with a link to it |
| `blog.post` | `e2e/blog.spec.ts` | opening a post from the index shows the article and a link to the Pipeline editor |

### Static and legal pages

| Flow | Owning spec | What the test proves |
| --- | --- | --- |
| `static.about` | `e2e/static.spec.ts` | the About page renders its story and sections |
| `static.contact` | `e2e/static.spec.ts` | the Contact page lists the email and GitHub channels |
| `static.connect` | `e2e/static.spec.ts` | the Claude connector page shows the address and copies it |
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
| `nav.mobile-menu` | `e2e/navigation.spec.ts` | the hamburger opens a slide-out dialog with every link (current page marked) and the language switcher; Escape closes it |
| `nav.drawer-focus-trap` | `e2e/navigation.spec.ts` | Tab and Shift+Tab stay inside the open mobile drawer |
| `footer.links` | `e2e/navigation.spec.ts` | the footer links reach the info and legal pages |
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
Visual regression is a local check only: CI does not run it. Run `pnpm test:visual` before pushing UI changes,
and regenerate the baselines on this machine with `pnpm test:visual:update` when a change is intended.
Behaviour assertions do not belong in `visual.spec.ts`, and screenshots do not belong in the other specs.

| Screenshot | Owning spec | Screen |
| --- | --- | --- |
| `visual.landing.desktop` | `e2e/visual.spec.ts` | landing page |
| `visual.market.desktop` | `e2e/visual.spec.ts` | market overview |
| `visual.stock.desktop` | `e2e/visual.spec.ts` | stock page |
| `visual.screener.desktop` | `e2e/visual.spec.ts` | screener |
| `visual.pipeline.desktop` | `e2e/visual.spec.ts` | pipeline editor with a template and its chart |
| `visual.pricing-signed-out.desktop` | `e2e/visual.spec.ts` | pricing for a signed-out visitor |
| `visual.pricing-free.desktop` | `e2e/visual.spec.ts` | pricing signed in on Free |
| `visual.pricing-pro.desktop` | `e2e/visual.spec.ts` | pricing signed in on Pro |
| `visual.pro-modal.desktop` | `e2e/visual.spec.ts` | Pro modal opened from a locked node |
| `visual.landing.mobile` | `e2e/visual.spec.ts` | landing page |
| `visual.market.mobile` | `e2e/visual.spec.ts` | market overview |
| `visual.stock.mobile` | `e2e/visual.spec.ts` | stock page |
| `visual.screener.mobile` | `e2e/visual.spec.ts` | screener |
| `visual.pipeline.mobile` | `e2e/visual.spec.ts` | pipeline as a list of steps with its chart |
| `visual.pricing-signed-out.mobile` | `e2e/visual.spec.ts` | pricing for a signed-out visitor |
| `visual.pricing-free.mobile` | `e2e/visual.spec.ts` | pricing signed in on Free |
| `visual.pricing-pro.mobile` | `e2e/visual.spec.ts` | pricing signed in on Pro |
| `visual.pro-modal.mobile` | `e2e/visual.spec.ts` | Pro modal opened from a locked node |

## Known product bugs the suite pins down

Tests marked `test.fail` document a bug that exists today. They pass while the bug is present and start failing
the moment it is fixed, which is the signal to delete the `test.fail` line.

None at the moment. The two earlier ones (the language switcher showing EN after a reload, and the `SearchBar`
blur handler calling `setTimeout` from the template) are fixed, so their `test.fail` markers and the
`ignoredPageErrors` tolerance are gone (the unused option is removed from the fixtures).

## Pro activation today

Pro is set only by a verified provider webhook (see `docs/billing.md`). The e2e suite uses the test-only fake provider. The plan comes only from the signed-in account on the server (`usePlan` reads the account state; `server/utils/entitlements.ts` never trusts a cookie or header). The old `kalmate-plan` localStorage value and cookie are no longer read; `plugins/plan.client.ts` removes them once. The pipeline Pro gates are covered by `e2e/pipeline-pro.spec.ts` (`pipeline-pro.template`, `pipeline-pro.ai`, `pipeline-pro.load`, `pipeline-pro.runner`) and `billing.pipeline-lock`. See `server/utils/entitlements.ts`
for what a real provider needs.

## Determinism rules

- Cold dev server: `e2e/support/global-setup.ts` visits every route twice (API mocked) before the first test, and
  `open()`/`settle()` wait for network idle, a mounted Vue app and `isHydrating === false` before any interaction.
- Fonts: the app serves its own typefaces (`public/fonts`), so the baselines do not depend on the machine's fonts.
- Waiting: no fixed sleeps in the visual spec; waits are state based (`expect.poll`, locators, `document.fonts`).
