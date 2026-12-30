<template>
  <div class="doc">
    <p class="text-lg">
      Kalmate's Pipeline has <strong>21 node types</strong> across 3 categories: <strong class="text-accent">Input</strong> (4), <strong class="text-accent">Process</strong> (13), and <strong class="text-accent">Output</strong> (4). This guide covers each node with what it does, its inputs, outputs and parameters.
    </p>

    <h2>Free vs Pro</h2>
    <p><strong class="text-accent">Free</strong> nodes (20 types) cover the basics: symbols, prices, SMA, EMA, RSI, Kalman filter, z-score, rebasing, fundamentals, fair value, charts and display.</p>
    <p><strong class="text-accent">Pro</strong> adds the Forecast node, a price projection with an uncertainty band, and the forecast template. USD 9.99 per month, with a 14-day free trial for new accounts.</p>

    <div class="doc-box">
      <h3 class="mb-3 text-lg font-extrabold text-ink">Input nodes</h3>
      <div class="space-y-4">
        <div class="border-t border-line pt-4 first:border-t-0 first:pt-0">
          <p class="text-lg font-bold leading-snug text-ink">1. Currency <span class="text-accent font-normal">(Free)</span></p>
          <p class="mt-1 text-base leading-normal text-soft">Pick two currencies (for example USD to CLP). Connect it to Price Feed to get the exchange-rate history.</p>
          <p class="mt-1 text-[0.9375rem] leading-snug text-mute"><span class="text-ink">Inputs:</span> none. <span class="text-ink">Outputs:</span> Symbol. <span class="text-ink">Parameters:</span> From and To currencies (default USD to CLP).</p>
        </div>
        <div class="border-t border-line pt-4 first:border-t-0 first:pt-0">
          <p class="text-lg font-bold leading-snug text-ink">2. Number <span class="text-accent font-normal">(Free)</span></p>
          <p class="mt-1 text-base leading-normal text-soft">A constant number, such as a weight, threshold or coefficient, to feed into calculations.</p>
          <p class="mt-1 text-[0.9375rem] leading-snug text-mute"><span class="text-ink">Inputs:</span> none. <span class="text-ink">Outputs:</span> Number. <span class="text-ink">Parameters:</span> Value (default 1).</p>
        </div>
        <div class="border-t border-line pt-4 first:border-t-0 first:pt-0">
          <p class="text-lg font-bold leading-snug text-ink">3. Symbol <span class="text-accent font-normal">(Free)</span></p>
          <p class="mt-1 text-base leading-normal text-soft">The ticker to analyze, such as AAPL or GOOGL. Start here for any stock pipeline.</p>
          <p class="mt-1 text-[0.9375rem] leading-snug text-mute"><span class="text-ink">Inputs:</span> none. <span class="text-ink">Outputs:</span> Symbol. <span class="text-ink">Parameters:</span> Ticker (default AAPL).</p>
        </div>
        <div class="border-t border-line pt-4 first:border-t-0 first:pt-0">
          <p class="text-lg font-bold leading-snug text-ink">4. Price Feed <span class="text-accent font-normal">(Free)</span></p>
          <p class="mt-1 text-base leading-normal text-soft">Fetches the latest price and up to 5 years of daily history for a symbol. The source of all price data.</p>
          <p class="mt-1 text-[0.9375rem] leading-snug text-mute"><span class="text-ink">Inputs:</span> Symbol. <span class="text-ink">Outputs:</span> Price, Price Series, Candle Series. <span class="text-ink">Parameters:</span> None.</p>
        </div>
      </div>
    </div>

    <div class="doc-box">
      <h3 class="mb-3 text-lg font-extrabold text-ink">Process nodes</h3>
      <div class="space-y-4">
        <div class="border-t border-line pt-4 first:border-t-0 first:pt-0">
          <p class="text-lg font-bold leading-snug text-ink">5. SMA <span class="text-accent font-normal">(Free)</span></p>
          <p class="mt-1 text-base leading-normal text-soft">Simple Moving Average: the average of the last N closes. Shows the general trend direction. The first N-1 days have no value and are left out.</p>
          <p class="mt-1 text-[0.9375rem] leading-snug text-mute"><span class="text-ink">Inputs:</span> Price Series. <span class="text-ink">Outputs:</span> SMA (series). <span class="text-ink">Parameters:</span> Period in days (2 to 400, default 20).</p>
        </div>
        <div class="border-t border-line pt-4 first:border-t-0 first:pt-0">
          <p class="text-lg font-bold leading-snug text-ink">6. EMA <span class="text-accent font-normal">(Free)</span></p>
          <p class="mt-1 text-base leading-normal text-soft">Exponential Moving Average: like SMA but weights recent prices more, so it reacts faster to trend changes. The first N-1 days are left out.</p>
          <p class="mt-1 text-[0.9375rem] leading-snug text-mute"><span class="text-ink">Inputs:</span> Price Series. <span class="text-ink">Outputs:</span> EMA (series). <span class="text-ink">Parameters:</span> Period in days (2 to 400, default 20).</p>
        </div>
        <div class="border-t border-line pt-4 first:border-t-0 first:pt-0">
          <p class="text-lg font-bold leading-snug text-ink">7. RSI <span class="text-accent font-normal">(Free)</span></p>
          <p class="mt-1 text-base leading-normal text-soft">Relative Strength Index (Wilder): momentum on a 0 to 100 scale. Above 70 is often read as overbought, below 30 as oversold.</p>
          <p class="mt-1 text-[0.9375rem] leading-snug text-mute"><span class="text-ink">Inputs:</span> Price Series. <span class="text-ink">Outputs:</span> RSI (latest value), RSI Series. <span class="text-ink">Parameters:</span> Period in days (2 to 100, default 14).</p>
        </div>
        <div class="border-t border-line pt-4 first:border-t-0 first:pt-0">
          <p class="text-lg font-bold leading-snug text-ink">8. Forecast <span class="text-accent font-normal">(Pro)</span></p>
          <p class="mt-1 text-base leading-normal text-soft">Projects the price forward with the chosen model and a 95% band. It also reports how that model did against the &quot;no change&quot; forecast on this asset&#x27;s own past. An estimate, not a trading signal and not a promise of returns.</p>
          <p class="mt-1 text-[0.9375rem] leading-snug text-mute"><span class="text-ink">Inputs:</span> Price Series. <span class="text-ink">Outputs:</span> Forecast (series with band), Median Forecast Return, Skill vs No Change. <span class="text-ink">Parameters:</span> Model (Auto, Trend, Autoregressive, Mean reversion; default Auto) and horizon in days (5 to 252, default 30).</p>
        </div>
        <div class="border-t border-line pt-4 first:border-t-0 first:pt-0">
          <p class="text-lg font-bold leading-snug text-ink">9. Kalman Filter <span class="text-accent font-normal">(Free)</span></p>
          <p class="mt-1 text-base leading-normal text-soft">Smooths the price with a local-trend Kalman filter to estimate its underlying level. Deviation is how far the price sits from that level; position is +1 when the price is below the level and -1 when above (a description, not a trading signal).</p>
          <p class="mt-1 text-[0.9375rem] leading-snug text-mute"><span class="text-ink">Inputs:</span> Price Series. <span class="text-ink">Outputs:</span> Smoothed (series), Deviation % (series), Position vs trend. <span class="text-ink">Parameters:</span> Smoothing (Responsive, Balanced default, Smooth).</p>
        </div>
        <div class="border-t border-line pt-4 first:border-t-0 first:pt-0">
          <p class="text-lg font-bold leading-snug text-ink">10. Z-Score <span class="text-accent font-normal">(Free)</span></p>
          <p class="mt-1 text-base leading-normal text-soft">How many standard deviations the log price sits from its own rolling mean. Below -2 is unusually low against its own history, above +2 unusually high. It describes the past window and does not say the price will revert.</p>
          <p class="mt-1 text-[0.9375rem] leading-snug text-mute"><span class="text-ink">Inputs:</span> Price Series. <span class="text-ink">Outputs:</span> Z-Score Series, Z-Score (latest value). <span class="text-ink">Parameters:</span> Window in days (20 to 1260, default 252).</p>
        </div>
        <div class="border-t border-line pt-4 first:border-t-0 first:pt-0">
          <p class="text-lg font-bold leading-snug text-ink">11. Rebase to 100 <span class="text-accent font-normal">(Free)</span></p>
          <p class="mt-1 text-base leading-normal text-soft">Rebases the price to 100 at the start of the chosen window, so assets with different prices can be compared on one chart. Also reports the change over the window.</p>
          <p class="mt-1 text-[0.9375rem] leading-snug text-mute"><span class="text-ink">Inputs:</span> Price Series. <span class="text-ink">Outputs:</span> Rebased Series, Change %. <span class="text-ink">Parameters:</span> Window: 1M, 3M, 6M, 1Y (default), 2Y or ALL.</p>
        </div>
        <div class="border-t border-line pt-4 first:border-t-0 first:pt-0">
          <p class="text-lg font-bold leading-snug text-ink">12. Fundamentals <span class="text-accent font-normal">(Free)</span></p>
          <p class="mt-1 text-base leading-normal text-soft">Company fundamentals (EPS, book value and free cash flow per share, net income, coverage) as publicly known on a given date. US-listed tickers only.</p>
          <p class="mt-1 text-[0.9375rem] leading-snug text-mute"><span class="text-ink">Inputs:</span> Symbol. <span class="text-ink">Outputs:</span> EPS (TTM), Book Value / Share, FCF / Share, Net Income (TTM), Free Cash Flow, Shares Outstanding, Coverage. <span class="text-ink">Parameters:</span> As of (optional date; empty means latest).</p>
        </div>
        <div class="border-t border-line pt-4 first:border-t-0 first:pt-0">
          <p class="text-lg font-bold leading-snug text-ink">13. Fair Value <span class="text-accent font-normal">(Free)</span></p>
          <p class="mt-1 text-base leading-normal text-soft">A valuation reference: applies the company&#x27;s own historical P/E and P/B multiples to today&#x27;s earnings and book value. Upside compares that estimate with the current price. It is not a forecast. US-listed tickers only.</p>
          <p class="mt-1 text-[0.9375rem] leading-snug text-mute"><span class="text-ink">Inputs:</span> Symbol, Price Series. <span class="text-ink">Outputs:</span> Fair Value, Upside %, P/E (TTM), P/B, Fair Value Series. <span class="text-ink">Parameters:</span> None.</p>
        </div>
        <div class="border-t border-line pt-4 first:border-t-0 first:pt-0">
          <p class="text-lg font-bold leading-snug text-ink">14. Compare to Reference <span class="text-accent font-normal">(Free)</span></p>
          <p class="mt-1 text-base leading-normal text-soft">Labels the price Undervalued or Overvalued against a reference (fair value, a target, another price) within a tolerance band, with the percentage gap. Descriptive only, not a buy or sell recommendation.</p>
          <p class="mt-1 text-[0.9375rem] leading-snug text-mute"><span class="text-ink">Inputs:</span> Price Series, Reference Value. <span class="text-ink">Outputs:</span> Undervalued (signal), Overvalued (signal), Difference %, Position. <span class="text-ink">Parameters:</span> Tolerance in percent points (0 to 50, default 2).</p>
        </div>
        <div class="border-t border-line pt-4 first:border-t-0 first:pt-0">
          <p class="text-lg font-bold leading-snug text-ink">15. Math <span class="text-accent font-normal">(Free)</span></p>
          <p class="mt-1 text-base leading-normal text-soft">Combines two values with +, -, × or ÷. Works on numbers, arrays and time series (series are matched by date).</p>
          <p class="mt-1 text-[0.9375rem] leading-snug text-mute"><span class="text-ink">Inputs:</span> A, B (any). <span class="text-ink">Outputs:</span> Result. <span class="text-ink">Parameters:</span> Operation (+, -, ×, ÷).</p>
        </div>
        <div class="border-t border-line pt-4 first:border-t-0 first:pt-0">
          <p class="text-lg font-bold leading-snug text-ink">16. Weighted Average <span class="text-accent font-normal">(Free)</span></p>
          <p class="mt-1 text-base leading-normal text-soft">Weighted average of several inputs, such as readings from different indicators. Put inputs on a common scale first: RSI (0 to 100) would swamp a Z-Score (about -3 to +3). Start with two inputs and add more as needed.</p>
          <p class="mt-1 text-[0.9375rem] leading-snug text-mute"><span class="text-ink">Inputs:</span> Input 1, Input 2, ... (any). <span class="text-ink">Outputs:</span> Weighted Average. <span class="text-ink">Parameters:</span> Weight per input (default 1).</p>
        </div>
        <div class="border-t border-line pt-4 first:border-t-0 first:pt-0">
          <p class="text-lg font-bold leading-snug text-ink">17. News <span class="text-accent font-normal">(Free)</span></p>
          <p class="mt-1 text-base leading-normal text-soft">Fetches the latest headlines for the symbol and scores their tone; higher values read as more positive. Useful as context next to the price, not as a signal on its own.</p>
          <p class="mt-1 text-[0.9375rem] leading-snug text-mute"><span class="text-ink">Inputs:</span> Symbol. <span class="text-ink">Outputs:</span> Sentiment, Articles. <span class="text-ink">Parameters:</span> None.</p>
        </div>
      </div>
    </div>

    <div class="doc-box">
      <h3 class="mb-3 text-lg font-extrabold text-ink">Output nodes</h3>
      <div class="space-y-4">
        <div class="border-t border-line pt-4 first:border-t-0 first:pt-0">
          <p class="text-lg font-bold leading-snug text-ink">18. Chart <span class="text-accent font-normal">(Free)</span></p>
          <p class="mt-1 text-base leading-normal text-soft">Plots connected series on a line chart with a date axis. Connect the price as the main series; indicators, forecasts and fair value go to the overlays. Secondary-scale series such as RSI and Z-Score are drawn in a panel below.</p>
          <p class="mt-1 text-[0.9375rem] leading-snug text-mute"><span class="text-ink">Inputs:</span> Main Series, Overlay A, Overlay B, Overlay C. <span class="text-ink">Outputs:</span> None. <span class="text-ink">Parameters:</span> None.</p>
        </div>
        <div class="border-t border-line pt-4 first:border-t-0 first:pt-0">
          <p class="text-lg font-bold leading-snug text-ink">19. Candle Chart <span class="text-accent font-normal">(Free)</span></p>
          <p class="mt-1 text-base leading-normal text-soft">Japanese candlestick chart of open, high, low and close. Overlays are drawn over the candles, aligned by date.</p>
          <p class="mt-1 text-[0.9375rem] leading-snug text-mute"><span class="text-ink">Inputs:</span> Candle Series, Overlay A, Overlay B, Overlay C. <span class="text-ink">Outputs:</span> None. <span class="text-ink">Parameters:</span> None.</p>
        </div>
        <div class="border-t border-line pt-4 first:border-t-0 first:pt-0">
          <p class="text-lg font-bold leading-snug text-ink">20. Display <span class="text-accent font-normal">(Free)</span></p>
          <p class="mt-1 text-base leading-normal text-soft">Shows a single value: a number formatted by its unit, or text. Connect the output of an indicator, calculation or input.</p>
          <p class="mt-1 text-[0.9375rem] leading-snug text-mute"><span class="text-ink">Inputs:</span> Value (any). <span class="text-ink">Outputs:</span> None. <span class="text-ink">Parameters:</span> None.</p>
        </div>
        <div class="border-t border-line pt-4 first:border-t-0 first:pt-0">
          <p class="text-lg font-bold leading-snug text-ink">21. Threshold check <span class="text-accent font-normal">(Free)</span></p>
          <p class="mt-1 text-base leading-normal text-soft">Checks a value against a threshold and reports whether the alert is Triggered or Watching. It only shows the result in the editor; it does not send notifications.</p>
          <p class="mt-1 text-[0.9375rem] leading-snug text-mute"><span class="text-ink">Inputs:</span> Value (any). <span class="text-ink">Outputs:</span> None. <span class="text-ink">Parameters:</span> Trigger when (above or below the threshold, default above), threshold (default 0).</p>
        </div>
      </div>
    </div>

    <h2>Quick Decision Guide</h2>
    <div class="doc-box">
      <div class="space-y-3 text-base [&>p]:flex [&>p]:gap-2">
        <p><span class="text-accent font-bold min-w-[24px]">→</span><strong class="text-ink min-w-[110px]">Watch one price:</strong><span class="text-soft">Symbol → Price Feed → Chart</span></p>
        <p><span class="text-accent font-bold min-w-[24px]">→</span><strong class="text-ink min-w-[110px]">Smooth noisy data:</strong><span class="text-soft">Symbol → Price Feed → Kalman Filter (Smoothed) → Chart overlay</span></p>
        <p><span class="text-accent font-bold min-w-[24px]">→</span><strong class="text-ink min-w-[110px]">Track trend:</strong><span class="text-soft">Symbol → Price Feed → SMA or EMA → Chart</span></p>
        <p><span class="text-accent font-bold min-w-[24px]">→</span><strong class="text-ink min-w-[110px]">Spot stretched prices:</strong><span class="text-soft">Symbol → Price Feed → Z-Score → Threshold check (trigger below -2)</span></p>
        <p><span class="text-accent font-bold min-w-[24px]">→</span><strong class="text-ink min-w-[110px]">Compare two assets:</strong><span class="text-soft">Symbol → Price Feed → Rebase to 100, for each asset, into one Chart</span></p>
        <p><span class="text-accent font-bold min-w-[24px]">→</span><strong class="text-ink min-w-[110px]">Check valuation:</strong><span class="text-soft">Symbol and Price Feed → Fair Value → Display (Upside %)</span></p>
        <p><span class="text-accent font-bold min-w-[24px]">→</span><strong class="text-ink min-w-[110px]">Project the price:</strong><span class="text-soft">Price Feed → Forecast → Chart overlay, and Median Forecast Return → Display</span></p>
        <p><span class="text-accent font-bold min-w-[24px]">→</span><strong class="text-ink min-w-[110px]">Combine indicators:</strong><span class="text-soft">RSI and Z-Score → Weighted Average → Display</span></p>
      </div>
    </div>

    <p class="mt-8">
      Ready to build? <NuxtLink to="/terminal/pipeline">Open the Pipeline Editor</NuxtLink>. Start with the <NuxtLink to="/blog/first-pipeline-tutorial">Beginner Tutorial</NuxtLink> if you haven't yet.
    </p>
  </div>
</template>
