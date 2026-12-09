<template>
  <div class="prose prose-invert max-w-none text-[#ccc] leading-relaxed space-y-4">
    <p class="text-lg">
      A financial terminal aggregates real-time market data, analytics, and tools into a single interface. Professional terminals like Bloomberg Terminal cost <strong class="text-white">over $24,000 per year</strong> per user.
    </p>

    <p>
      Kalmate brings the same core capabilities — live quotes, charts, portfolio tracking, screening, and alerts — directly in your browser at <strong class="text-white">zero cost</strong>, no sign-up required.
    </p>

    <div class="bg-[#111] border border-[#222] rounded-xl p-6 my-8">
      <h3 class="text-[#00c853] text-sm font-mono tracking-widest mb-3">COST COMPARISON</h3>
      <div class="grid grid-cols-2 gap-4 text-sm">
        <div class="bg-[#0a0a0a] rounded-lg p-4 border border-[#222]">
          <div class="text-[#888] mb-1">Bloomberg Terminal</div>
          <div class="text-white text-2xl font-bold">$24,000</div>
          <div class="text-[#888] text-xs">per year, per user</div>
        </div>
        <div class="bg-[#0a0a0a] rounded-lg p-4 border border-[#00c853]/30">
          <div class="text-[#888] mb-1">Kalmate</div>
          <div class="text-[#00c853] text-2xl font-bold">$0</div>
          <div class="text-[#888] text-xs">forever, unlimited users</div>
        </div>
      </div>
    </div>

    <h2 class="text-2xl font-bold text-white mt-8 mb-4">What Data Does Kalmate Cover?</h2>
    <p>
      Kalmate tracks <strong class="text-white">29 key symbols</strong> across <strong class="text-white">6 asset classes</strong> out of the box, with full search across thousands more via Yahoo Finance:
    </p>

    <div class="bg-[#111] border border-[#222] rounded-xl p-6 my-6">
      <div class="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
        <div>
          <h4 class="text-[#2979ff] font-bold mb-2">Equities</h4>
          <div class="text-[#ccc] space-y-1">
            <div>SPY, QQQ, AAPL, MSFT, GOOGL, AMZN, NVDA, META, TSLA</div>
          </div>
        </div>
        <div>
          <h4 class="text-[#2979ff] font-bold mb-2">Indices</h4>
          <div class="text-[#ccc] space-y-1">
            <div>S&P 500 (^GSPC), NASDAQ (^IXIC), DOW (^DJI), NIKKEI 225 (^N225)</div>
          </div>
        </div>
        <div>
          <h4 class="text-[#2979ff] font-bold mb-2">Forex & Bonds</h4>
          <div class="text-[#ccc] space-y-1">
            <div>USD/EUR, USD/CLP, USD/BRL, US 10Y (^TNX), US 30Y (^TYX), US 5Y (^FVX)</div>
          </div>
        </div>
        <div>
          <h4 class="text-[#2979ff] font-bold mb-2">Commodities & Crypto</h4>
          <div class="text-[#ccc] space-y-1">
            <div>Gold (GC=F), Silver (SI=F), Crude Oil (CL=F), Bitcoin (BTC-USD), Ethereum (ETH-USD)</div>
          </div>
        </div>
      </div>
    </div>

    <h2 class="text-2xl font-bold text-white mt-8 mb-4">Try It Now: Watch AAPL Move in Real Time</h2>
    <p>
      Open <NuxtLink to="/terminal/stock/AAPL" class="text-[#00c853] hover:underline">Kalmate's AAPL page</NuxtLink> right now. You'll see the current price, daily change, and a candlestick chart with 6 time ranges (1d to 1y). The price refreshes every <strong class="text-white">30 seconds</strong>. Come back in a few minutes and watch it update.
    </p>

    <div class="bg-[#0a0a0a] border border-[#222] rounded-xl p-4 my-6 font-mono text-xs">
      <div class="text-[#888] mb-2">// Live data flow</div>
      <div class="text-[#ccc]">Kalmate → Yahoo Finance → Real-time quote → Your browser</div>
      <div class="text-[#888] mt-2">// Cache refresh cycle</div>
      <div class="text-[#ccc]">Quotes: 30s | History: 5min | News: 5min | Search: 10min</div>
    </div>

    <h2 class="text-2xl font-bold text-white mt-8 mb-4">Core Features, No Paywall</h2>
    <ul class="list-disc pl-6 space-y-2">
      <li><strong class="text-white">Market Dashboard</strong> — 6 asset categories in a single-page view with real-time prices, change %, and color-coded movement</li>
      <li><strong class="text-white">Professional Charts</strong> — Candlestick + volume charts with 6 time ranges (1d/5d/1mo/3mo/6mo/1y)</li>
      <li><strong class="text-white">Stock Screener</strong> — Search and filter thousands of instruments with 5 presets: Top gainers, Top losers, Tech stocks, Dividend, Growth</li>
      <li><strong class="text-white">Portfolio Tracker</strong> — Add positions, track real-time P&amp;L, stored locally in your browser</li>
      <li><strong class="text-white">Price Alerts</strong> — Set above/below thresholds with 30-second polling and browser notifications</li>
      <li><strong class="text-white">Data Pipeline</strong> — Visual node editor with 21 node types across 3 categories: input, process, output</li>
    </ul>

    <h2 class="text-2xl font-bold text-white mt-8 mb-4">The Pipeline: Kalmate's Superpower</h2>
    <p>
      Unlike traditional terminals, Kalmate includes a <NuxtLink to="/terminal/pipeline" class="text-[#00c853] hover:underline">visual data pipeline</NuxtLink> where you connect nodes to build custom analysis. Drag a <strong class="text-white">Symbol</strong>, connect it to a <strong class="text-white">Price Feed</strong>, then to a <strong class="text-white">Kalman Filter</strong> and a <strong class="text-white">Chart</strong>, no coding required.
    </p>
    <p>
      20 node types are free, including SMA, EMA and RSI, and the Pro Forecast node adds price projections with an uncertainty band.
    </p>

    <div class="bg-[#111] border border-[#222] rounded-xl p-6 my-6">
      <h3 class="text-[#00c853] text-sm font-mono tracking-widest mb-3">PIPELINE NODES</h3>
      <div class="grid grid-cols-3 gap-3 text-xs">
        <div class="bg-[#0a0a0a] rounded-lg p-3 border border-[#2979ff]/30">
          <div class="text-[#2979ff] font-bold">Input</div>
          <div class="text-[#ccc] mt-1">Symbol, Price Feed, Number, Currency</div>
        </div>
        <div class="bg-[#0a0a0a] rounded-lg p-3 border border-[#00c853]/30">
          <div class="text-[#00c853] font-bold">Process</div>
          <div class="text-[#ccc] mt-1">Kalman Filter, Z-Score, Rebase to 100, Fundamentals, Fair Value, Compare to Reference, SMA, EMA, RSI, Forecast, Math, Weighted Average, News</div>
        </div>
        <div class="bg-[#0a0a0a] rounded-lg p-3 border border-[#ff69b4]/30">
          <div class="text-[#ff69b4] font-bold">Output</div>
          <div class="text-[#ccc] mt-1">Chart, Candle Chart, Display, Threshold check</div>
        </div>
      </div>
    </div>

    <h2 class="text-2xl font-bold text-white mt-8 mb-4">Open Source, Free Forever</h2>
    <p>
      Kalmate is <a href="https://github.com/eanorambuena/kalmate" target="_blank" rel="noopener noreferrer" class="text-[#00c853] hover:underline">open source on GitHub</a>. Built with Nuxt 4, Vue 3, and Tailwind CSS, deployed on Cloudflare Pages. No accounts, no API keys, no hidden fees.
    </p>
    <p>
      Ready to explore? <NuxtLink to="/terminal" class="text-[#00c853] hover:underline">Launch the terminal</NuxtLink> and start tracking markets today.
    </p>
  </div>
</template>
