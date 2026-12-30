<template>
  <div class="doc">
    <p class="text-lg">
      A financial terminal aggregates real-time market data, analytics, and tools into a single interface. Professional terminals like Bloomberg Terminal cost <strong>over $24,000 per year</strong> per user.
    </p>

    <p>
      Kalmate brings the same core capabilities — live quotes, charts, portfolio tracking, screening, and alerts — directly in your browser at <strong>zero cost</strong>, no sign-up required.
    </p>

    <div class="doc-box">
      <p class="mb-3 text-lg font-extrabold text-ink">Cost comparison</p>
      <div class="grid grid-cols-2 gap-4 text-base">
        <div class="bg-sky rounded-lg p-4 border border-line">
          <div class="text-mute mb-1">Bloomberg Terminal</div>
          <div class="text-ink text-2xl font-bold">$24,000</div>
          <div class="text-[0.9375rem] text-mute">per year, per user</div>
        </div>
        <div class="bg-sky rounded-lg p-4 border border-accent/30">
          <div class="text-mute mb-1">Kalmate</div>
          <div class="text-accent text-2xl font-bold">$0</div>
          <div class="text-[0.9375rem] text-mute">forever, unlimited users</div>
        </div>
      </div>
    </div>

    <h2>What Data Does Kalmate Cover?</h2>
    <p>
      Kalmate tracks <strong>29 key symbols</strong> across <strong>6 asset classes</strong> out of the box, with full search across thousands more via Yahoo Finance:
    </p>

    <div class="doc-box">
      <div class="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
        <div>
          <h3 class="text-accent font-bold mb-2">Equities</h3>
          <div class="text-soft space-y-1">
            <div>SPY, QQQ, AAPL, MSFT, GOOGL, AMZN, NVDA, META, TSLA</div>
          </div>
        </div>
        <div>
          <h3 class="text-accent font-bold mb-2">Indices</h3>
          <div class="text-soft space-y-1">
            <div>S&P 500 (^GSPC), NASDAQ (^IXIC), DOW (^DJI), NIKKEI 225 (^N225)</div>
          </div>
        </div>
        <div>
          <h3 class="text-accent font-bold mb-2">Forex & Bonds</h3>
          <div class="text-soft space-y-1">
            <div>USD/EUR, USD/CLP, USD/BRL, US 10Y (^TNX), US 30Y (^TYX), US 5Y (^FVX)</div>
          </div>
        </div>
        <div>
          <h3 class="text-accent font-bold mb-2">Commodities & Crypto</h3>
          <div class="text-soft space-y-1">
            <div>Gold (GC=F), Silver (SI=F), Crude Oil (CL=F), Bitcoin (BTC-USD), Ethereum (ETH-USD)</div>
          </div>
        </div>
      </div>
    </div>

    <h2>Try It Now: Watch AAPL Move in Real Time</h2>
    <p>
      Open <NuxtLink to="/terminal/stock/AAPL" class="text-up hover:underline">Kalmate's AAPL page</NuxtLink> right now. You'll see the current price, daily change, and a candlestick chart with 6 time ranges (1d to 1y). The price refreshes every <strong>30 seconds</strong>. Come back in a few minutes and watch it update.
    </p>

    <div class="doc-box text-base">
      <div class="text-mute mb-2">// Live data flow</div>
      <div class="text-soft">Kalmate → Yahoo Finance → Real-time quote → Your browser</div>
      <div class="text-mute mt-2">// Cache refresh cycle</div>
      <div class="text-soft">Quotes: 30s | History: 5min | News: 5min | Search: 10min</div>
    </div>

    <h2>Core Features, No Paywall</h2>
    <ul>
      <li><strong>Market Dashboard</strong> — 6 asset categories in a single-page view with real-time prices, change %, and color-coded movement</li>
      <li><strong>Professional Charts</strong> — Candlestick + volume charts with 6 time ranges (1d/5d/1mo/3mo/6mo/1y)</li>
      <li><strong>Stock Screener</strong> — Search and filter thousands of instruments with 5 presets: Top gainers, Top losers, Tech stocks, Dividend, Growth</li>
      <li><strong>Portfolio Tracker</strong> — Add positions, track real-time P&amp;L, stored locally in your browser</li>
      <li><strong>Price Alerts</strong> — Set above/below thresholds with 30-second polling and browser notifications</li>
      <li><strong>Data Pipeline</strong> — Visual node editor with 21 node types across 3 categories: input, process, output</li>
    </ul>

    <h2>The Pipeline: Kalmate's Superpower</h2>
    <p>
      Unlike traditional terminals, Kalmate includes a <NuxtLink to="/terminal/pipeline">visual data pipeline</NuxtLink> where you connect nodes to build custom analysis. Add a <strong>Symbol</strong>, connect it to a <strong>Price Feed</strong>, then to a <strong>Kalman Filter</strong> and a <strong>Chart</strong>, no coding required.
    </p>
    <p>
      20 node types are free, including SMA, EMA and RSI, and the Pro Forecast node adds price projections with an uncertainty band.
    </p>

    <div class="doc-box">
      <h3 class="mb-3 text-lg font-extrabold text-ink">Pipeline nodes</h3>
      <div class="grid grid-cols-3 gap-3 text-xs">
        <div class="rounded-xl bg-panel p-4">
          <div class="text-accent font-bold">Input</div>
          <div class="text-soft mt-1">Symbol, Price Feed, Number, Currency</div>
        </div>
        <div class="rounded-xl bg-panel p-4">
          <div class="text-accent font-bold">Process</div>
          <div class="text-soft mt-1">Kalman Filter, Z-Score, Rebase to 100, Fundamentals, Fair Value, Compare to Reference, SMA, EMA, RSI, Forecast, Math, Weighted Average, News</div>
        </div>
        <div class="rounded-xl bg-panel p-4">
          <div class="text-accent font-bold">Output</div>
          <div class="text-soft mt-1">Chart, Candle Chart, Display, Threshold check</div>
        </div>
      </div>
    </div>

    <h2>Open Source, Free Forever</h2>
    <p>
      Kalmate is <a href="https://github.com/eanorambuena/kalmate" target="_blank" rel="noopener noreferrer">open source on GitHub</a>. Built with Nuxt 4, Vue 3, and Tailwind CSS, deployed on Cloudflare Pages. No accounts, no API keys, no hidden fees.
    </p>
    <p>
      Ready to explore? <NuxtLink to="/terminal">Launch the terminal</NuxtLink> and start tracking markets today.
    </p>
  </div>
</template>
