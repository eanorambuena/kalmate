<template>
  <div class="prose prose-invert max-w-none text-soft leading-relaxed space-y-4">
    <p class="text-lg">
      Diversification is the practice of spreading investments across assets that behave differently. High-quality government bonds have often held up when stocks fell, though not always (in 2022 both fell together), and gold has tended to gain when the dollar weakens. The goal: returns that vary less over time, not higher returns.
    </p>

    <div class="bg-panel border border-line rounded-xl p-6 my-6">
      <p class="text-accent text-sm font-mono tracking-widest mb-4">SAMPLE DIVERSIFIED PORTFOLIO</p>
      <p class="text-xs text-mute mb-4">An illustrative allocation to explain the idea, not a recommendation. Track positions in <NuxtLink to="/terminal/portfolio" class="text-accent hover:underline">Kalmate's Portfolio Tracker</NuxtLink></p>
      <div class="overflow-x-auto">
        <table class="text-xs w-full">
          <thead>
            <tr class="text-mute border-b border-line">
              <th class="text-left py-2 pr-4">Asset</th>
              <th class="text-left py-2 pr-4">Symbol</th>
              <th class="text-right py-2 pr-4">Allocation</th>
              <th class="text-right py-2 pr-4">Shares</th>
              <th class="text-left py-2 pl-4">Role</th>
            </tr>
          </thead>
          <tbody class="text-soft">
            <tr class="border-b border-line">
              <td class="py-2 pr-4 font-bold text-ink">S&P 500 ETF</td>
              <td class="py-2 pr-4 text-accent">SPY</td>
              <td class="text-right py-2 pr-4">40%</td>
              <td class="text-right py-2 pr-4">10</td>
              <td class="text-left py-2 pl-4">Core US equities</td>
            </tr>
            <tr class="border-b border-line">
              <td class="py-2 pr-4 font-bold text-ink">Nasdaq ETF</td>
              <td class="py-2 pr-4 text-accent">QQQ</td>
              <td class="text-right py-2 pr-4">15%</td>
              <td class="text-right py-2 pr-4">5</td>
              <td class="text-left py-2 pl-4">Tech/growth exposure</td>
            </tr>
            <tr class="border-b border-line">
              <td class="py-2 pr-4 font-bold text-ink">US Treasuries (reference: 10Y yield)</td>
              <td class="py-2 pr-4 text-accent">^TNX</td>
              <td class="text-right py-2 pr-4">20%</td>
              <td class="text-right py-2 pr-4">—</td>
              <td class="text-left py-2 pl-4">Fixed income hedge</td>
            </tr>
            <tr class="border-b border-line">
              <td class="py-2 pr-4 font-bold text-ink">Gold</td>
              <td class="py-2 pr-4 text-accent">GC=F</td>
              <td class="text-right py-2 pr-4">10%</td>
              <td class="text-right py-2 pr-4">—</td>
              <td class="text-left py-2 pl-4">Inflation hedge</td>
            </tr>
            <tr class="border-b border-line">
              <td class="py-2 pr-4 font-bold text-ink">Crude Oil</td>
              <td class="py-2 pr-4 text-accent">CL=F</td>
              <td class="text-right py-2 pr-4">5%</td>
              <td class="text-right py-2 pr-4">—</td>
              <td class="text-left py-2 pl-4">Commodity diversification</td>
            </tr>
            <tr class="border-b border-line">
              <td class="py-2 pr-4 font-bold text-ink">Bitcoin</td>
              <td class="py-2 pr-4 text-accent">BTC-USD</td>
              <td class="text-right py-2 pr-4">5%</td>
              <td class="text-right py-2 pr-4">—</td>
              <td class="text-left py-2 pl-4">Alternative asset</td>
            </tr>
            <tr>
              <td class="py-2 pr-4 font-bold text-ink">Ethereum</td>
              <td class="py-2 pr-4 text-accent">ETH-USD</td>
              <td class="text-right py-2 pr-4">5%</td>
              <td class="text-right py-2 pr-4">—</td>
              <td class="text-left py-2 pl-4">Alternative asset</td>
            </tr>
          </tbody>
        </table>
      </div>
      <div class="border-t border-line mt-4 pt-4 text-xs text-mute">
        <span class="text-ink">Total allocation:</span> 100% | All symbols trackable in Kalmate's Market Dashboard
      </div>
    </div>

    <h2 class="text-2xl font-bold text-ink mt-8 mb-4">Step 1: Core Equities (40%)</h2>
    <p>
      Start with a broad market ETF. <NuxtLink to="/terminal/stock/SPY" class="text-accent hover:underline">SPY</NuxtLink> tracks the S&P 500, giving you exposure to 500 of the largest US companies across all sectors. In Kalmate, you can see SPY's current price, 52-week high/low, volume, and market cap instantly.
    </p>

    <h2 class="text-2xl font-bold text-ink mt-8 mb-4">Step 2: Growth Exposure (15%)</h2>
    <p>
      <NuxtLink to="/terminal/stock/QQQ" class="text-accent hover:underline">QQQ</NuxtLink> tracks the Nasdaq-100, heavy on tech: Apple, Microsoft, Nvidia, Meta, Google, Amazon, Tesla. That concentration means QQQ overlaps heavily with SPY. Use Kalmate's <NuxtLink to="/terminal/screener" class="text-accent hover:underline">Screener</NuxtLink> with the "Tech stocks" preset to discover more.
    </p>

    <h2 class="text-2xl font-bold text-ink mt-8 mb-4">Step 3: Bonds for Stability (20%)</h2>
    <p>
      Government bonds have often, but not always, cushioned equity drawdowns. Note that ^TNX is a yield, not a price you can buy: bond prices move opposite to yields, and the exposure itself comes from a bond fund or the bonds themselves. The <NuxtLink to="/terminal/stock/%5ETNX" class="text-accent hover:underline">US 10-Year Treasury yield (^TNX)</NuxtLink> is the benchmark. Track it alongside the 5-year (^FVX) and 30-year (^TYX) in Kalmate's bond section. How much a bond allocation cushions a fall depends on duration and on whether inflation is driving rates; in 2022 stocks and bonds fell together.
    </p>

    <div class="bg-panel border border-line rounded-xl p-6 my-6">
      <h3 class="text-accent text-sm font-mono tracking-widest mb-3">TYPICAL CORRELATIONS (THEY CHANGE OVER TIME)</h3>
      <div class="grid grid-cols-2 gap-4 text-sm">
        <div class="bg-sky rounded-lg p-4">
          <div class="text-accent text-xs mb-1">Low correlation pairs</div>
          <div class="text-soft">Stocks ↔ Bonds</div>
          <div class="text-soft">Stocks ↔ Gold</div>
          <div class="text-soft">Bonds ↔ Commodities</div>
        </div>
        <div class="bg-sky rounded-lg p-4">
          <div class="text-mute text-xs mb-1">High correlation pairs</div>
          <div class="text-soft">SPY ↔ QQQ</div>
          <div class="text-soft">BTC ↔ ETH</div>
          <div class="text-soft">Gold ↔ Silver</div>
        </div>
      </div>
    </div>

    <h2 class="text-2xl font-bold text-ink mt-8 mb-4">Step 4: Commodities (15%)</h2>
    <p>
      Gold (<NuxtLink to="/terminal/stock/GC%3DF" class="text-accent hover:underline">GC=F</NuxtLink>) acts as an inflation hedge and store of value. Silver (<NuxtLink to="/terminal/stock/SI%3DF" class="text-accent hover:underline">SI=F</NuxtLink>) has industrial demand too. Crude Oil (<NuxtLink to="/terminal/stock/CL%3DF" class="text-accent hover:underline">CL=F</NuxtLink>) moves with economic activity. GC=F and CL=F are futures prices; their correlation with equities is usually low but varies by period. Track all five of Kalmate's commodity symbols in real time.
    </p>

    <h2 class="text-2xl font-bold text-ink mt-8 mb-4">Step 5: Crypto (10%)</h2>
    <p>
      Bitcoin (<NuxtLink to="/terminal/stock/BTC-USD" class="text-accent hover:underline">BTC-USD</NuxtLink>) and Ethereum (<NuxtLink to="/terminal/stock/ETH-USD" class="text-accent hover:underline">ETH-USD</NuxtLink>) are now established alternative assets. Their volatility is several times that of broad equity indexes, which is why this example keeps them to a small share; you can monitor both alongside Solana (<NuxtLink to="/terminal/stock/SOL-USD" class="text-accent hover:underline">SOL-USD</NuxtLink>) in Kalmate's crypto section.
    </p>

    <div class="bg-sky border border-line rounded-xl p-4 my-6 font-mono text-xs">
      <div class="text-mute mb-2">// How to set up in Kalmate</div>
      <div class="text-soft">1. Open <span class="text-accent">Market Dashboard</span> → check all 6 asset categories</div>
      <div class="text-soft">2. Open <span class="text-accent">Portfolio Tracker</span> → add positions with symbol, shares, avg price</div>
      <div class="text-soft">3. Open <span class="text-accent">Alerts</span> → set price alerts for rebalancing thresholds</div>
      <div class="text-mute mt-2">// Data refreshes every 30s. All data stored locally in your browser.</div>
    </div>

    <h2 class="text-2xl font-bold text-ink mt-8 mb-4">Track It All in Kalmate</h2>
    <p>
      Kalmate covers every asset class mentioned above: 9 equities, 4 indices, 3 forex pairs, 4 bonds, 5 commodities, and 4 crypto symbols — all in a single dashboard. Plus the screener can find thousands more.
    </p>
    <p>
      Add positions, track real-time P&amp;L, set alerts for price targets, and use the Pipeline to build custom analysis. No sign-up, no cost.
    </p>
    <p class="mt-6">
      <NuxtLink to="/terminal/portfolio" class="inline-flex items-center gap-2 bg-primary text-onprimary font-bold px-6 py-3 rounded-lg hover:opacity-90 transition-colors text-sm">
        START TRACKING →
      </NuxtLink>
    </p>
  </div>
</template>
