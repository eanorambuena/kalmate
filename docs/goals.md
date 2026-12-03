# Product goals

Audience: a mix of retail investors, quant hobbyists and Chilean users. The pipeline editor is the core of the product and comes first.

Each goal is done when its check passes on production (kalmate.pages.dev).

## 1. Pipeline editor (priority)

1. **Visible AI entry point.** "Generate with AI" is a labelled button in the toolbar and a prompt on the empty canvas, not an icon-only button.
   Check: a new visitor finds it in under 10 seconds without hovering.
2. **Ask before applying an AI plan.** When the canvas is not empty, the user chooses "Replace" (undoable) or "Add next to it".
   Check: both options work, and Undo restores the previous pipeline.
3. **No overlapping nodes.** Templates and AI plans are auto-laid out, then the view fits to screen.
   Check: nodes do not overlap and the whole graph is visible after loading any template or AI plan.
4. **Pro gating everywhere.** For free users, AI and templates only use free nodes. A Pro node appears with an upgrade hint instead of running.
   Check: a free user cannot run SMA/EMA/RSI/Forecast through AI or templates.
5. **Small screens.** The editor is usable at laptop (1280px) and phone (390px) widths.
   Check: you can add a node, connect it and see a chart at both widths.

## 2. Reliability and data

6. **`/terminal` cold load.** It sometimes takes over 60 seconds or never answers, then loads in 0.3 seconds.
   Check: the first load answers in under 3 seconds.
7. **Screener.** `/api/screener` returns `[]` for every preset.
   Check: Top Gainers, Top Losers, Tech and Dividend each list results.
8. **Missing fields.** Market Cap shows "-" for AAPL.
   Check: AAPL shows its market cap.

## 3. Pricing

9. **Pro price.** Shown as "$9.990"; it should read **USD 9.99**.
