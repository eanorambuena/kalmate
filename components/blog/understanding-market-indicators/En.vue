<template>
  <div class="prose prose-invert max-w-none text-[#ccc] leading-relaxed space-y-4">
    <p class="text-lg">
      Technical indicators help you describe the trend beneath market noise. In this guide, we'll walk through three indicators available in Kalmate's <NuxtLink to="/terminal/pipeline" class="text-[#00c853] hover:underline">Pipeline</NuxtLink> — and show you the actual math with real numbers.
    </p>

    <h2 class="text-2xl font-bold text-white mt-8 mb-4">Simple Moving Average (SMA)</h2>
    <p>
      The SMA calculates the average price over a fixed window. Each day gets equal weight.
    </p>

    <div class="bg-[#111] border border-[#222] rounded-xl p-6 my-6">
      <h3 class="text-[#2979ff] text-sm font-mono tracking-widest mb-3">SMA(3) — STEP BY STEP</h3>
      <p class="text-xs text-[#888] mb-3">Using illustrative closing prices (round numbers, not real AAPL data)</p>
      <div class="overflow-x-auto">
        <table class="text-xs w-full">
          <thead>
            <tr class="text-[#888] border-b border-[#222]">
              <th class="text-left py-2 pr-4">Day</th>
              <th class="text-right py-2 pr-4">Close</th>
              <th class="text-right py-2 pr-4">SMA(3)</th>
              <th class="text-left py-2 pl-4 text-[#555]">Calculation</th>
            </tr>
          </thead>
          <tbody class="text-[#ccc]">
            <tr class="border-b border-[#1a1a1a]">
              <td class="py-2 pr-4">1</td>
              <td class="text-right py-2 pr-4">100</td>
              <td class="text-right py-2 pr-4 text-[#555]">—</td>
              <td class="text-left py-2 pl-4 text-[#555]">not enough data</td>
            </tr>
            <tr class="border-b border-[#1a1a1a]">
              <td class="py-2 pr-4">2</td>
              <td class="text-right py-2 pr-4">102</td>
              <td class="text-right py-2 pr-4 text-[#555]">—</td>
              <td class="text-left py-2 pl-4 text-[#555]">not enough data</td>
            </tr>
            <tr class="border-b border-[#1a1a1a]">
              <td class="py-2 pr-4">3</td>
              <td class="text-right py-2 pr-4">101</td>
              <td class="text-right py-2 pr-4 text-[#00c853]">101.00</td>
              <td class="text-left py-2 pl-4">(100 + 102 + 101) ÷ 3</td>
            </tr>
            <tr class="border-b border-[#1a1a1a]">
              <td class="py-2 pr-4">4</td>
              <td class="text-right py-2 pr-4">103</td>
              <td class="text-right py-2 pr-4 text-[#00c853]">102.00</td>
              <td class="text-left py-2 pl-4">(102 + 101 + 103) ÷ 3</td>
            </tr>
            <tr>
              <td class="py-2 pr-4">5</td>
              <td class="text-right py-2 pr-4">105</td>
              <td class="text-right py-2 pr-4 text-[#00c853]">103.00</td>
              <td class="text-left py-2 pl-4">(101 + 103 + 105) ÷ 3</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <p>
      The SMA smooths out daily fluctuations. On day 5, the price jumped to 105, but the SMA only moved to 103 — it lags because it averages the last 3 days equally.
    </p>

    <h2 class="text-2xl font-bold text-white mt-8 mb-4">Exponential Moving Average (EMA)</h2>
    <p>
      The EMA gives more weight to recent prices, making it more responsive. The formula uses a multiplier: <strong class="text-white">Multiplier = 2 ÷ (period + 1)</strong>.
    </p>

    <div class="bg-[#111] border border-[#222] rounded-xl p-6 my-6">
      <h3 class="text-[#2979ff] text-sm font-mono tracking-widest mb-3">EMA(3) — SAME DATA, FASTER RESPONSE</h3>
      <p class="text-xs text-[#888] mb-3">EMA multiplier for period 3: 2 ÷ (3 + 1) = 0.5</p>
      <div class="overflow-x-auto">
        <table class="text-xs w-full">
          <thead>
            <tr class="text-[#888] border-b border-[#222]">
              <th class="text-left py-2 pr-4">Day</th>
              <th class="text-right py-2 pr-4">Close</th>
              <th class="text-right py-2 pr-4">EMA(3)</th>
              <th class="text-left py-2 pl-4 text-[#555]">Formula</th>
            </tr>
          </thead>
          <tbody class="text-[#ccc]">
            <tr class="border-b border-[#1a1a1a]">
              <td class="py-2 pr-4">1</td>
              <td class="text-right py-2 pr-4">100</td>
              <td class="text-right py-2 pr-4 text-[#555]">—</td>
              <td class="text-left py-2 pl-4 text-[#555]">seed with SMA</td>
            </tr>
            <tr class="border-b border-[#1a1a1a]">
              <td class="py-2 pr-4">2</td>
              <td class="text-right py-2 pr-4">102</td>
              <td class="text-right py-2 pr-4 text-[#555]">—</td>
              <td class="text-left py-2 pl-4 text-[#555]">seed with SMA</td>
            </tr>
            <tr class="border-b border-[#1a1a1a]">
              <td class="py-2 pr-4">3</td>
              <td class="text-right py-2 pr-4">101</td>
              <td class="text-right py-2 pr-4 text-[#00c853]">101.00</td>
              <td class="text-left py-2 pl-4">seed = SMA = 101.00</td>
            </tr>
            <tr class="border-b border-[#1a1a1a]">
              <td class="py-2 pr-4">4</td>
              <td class="text-right py-2 pr-4">103</td>
              <td class="text-right py-2 pr-4 text-[#00c853]">102.00</td>
              <td class="text-left py-2 pl-4">103 × 0.5 + 101 × 0.5</td>
            </tr>
            <tr>
              <td class="py-2 pr-4">5</td>
              <td class="text-right py-2 pr-4">105</td>
              <td class="text-right py-2 pr-4 text-[#00c853]">103.50</td>
              <td class="text-left py-2 pl-4">105 × 0.5 + 102 × 0.5</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <p>
      Notice the difference on day 5: SMA = 103.00 vs EMA = 103.50. The EMA reacted faster because it weighted the latest price (105) at 50% instead of 33%. The trade-off: the EMA follows recent moves more closely, so it also reacts more to noise.
    </p>

    <h2 class="text-2xl font-bold text-white mt-8 mb-4">Kalman Filter — Uncertainty-Weighted Smoothing</h2>
    <p>
      The Kalman filter is a recursive algorithm that estimates the "true" price by filtering out noise. Unlike SMA/EMA which use fixed windows, the Kalman filter <strong class="text-white">weights each new price by how uncertain its current estimate is</strong>. Kalmate's node models the log price as a level plus a slope; the Smoothing preset fixes how much noise it expects, so it does not re-estimate volatility as markets change.
    </p>

    <div class="bg-[#0a0a0a] border border-[#222] rounded-xl p-4 my-6 font-mono text-xs">
      <div class="text-[#888] mb-2">// Kalman Filter node — local linear trend on ln(price)</div>
      <div class="text-[#ccc]">state = { level, slope }</div>
      <div class="text-[#ccc]">predict: level[t|t-1] = level[t-1] + slope[t-1]</div>
      <div class="text-[#ccc]">update: level[t] = level[t|t-1] + KalmanGain × (ln price[t] - level[t|t-1])</div>
      <div class="text-[#888] mt-2">// The Smoothing preset sets the process-to-measurement noise ratio q</div>
      <div class="text-[#ccc]">{ responsive: 0.05, balanced: 0.005, smooth: 0.0005 }</div>
    </div>

    <p>
      In Kalmate's Pipeline, the Kalman Filter node outputs: <strong class="text-white">smoothed price</strong> (its estimate of the underlying level), <strong class="text-white">deviation %</strong> (how far the price sits from that level), and a <strong class="text-white">position vs trend</strong> (+1 when the price is below the level, -1 when above). It's particularly useful for noisy markets where SMA/EMA give inconsistent readings.
    </p>

    <div class="bg-[#111] border border-[#222] rounded-xl p-6 my-6">
      <h3 class="text-[#00c853] text-sm font-mono tracking-widest mb-3">SMA vs EMA vs KALMAN — WHEN TO USE WHAT</h3>
      <div class="space-y-4 text-sm">
        <div class="flex gap-4 bg-[#0a0a0a] rounded-lg p-4">
          <div class="text-[#2979ff] font-bold shrink-0 w-12">SMA</div>
          <div class="text-[#ccc]">Best for identifying long-term trend direction. SMA(50) crossing above or below SMA(200) is the pattern traders call a "golden cross" or "death cross"; it describes a past trend change and does not predict the next one.</div>
        </div>
        <div class="flex gap-4 bg-[#0a0a0a] rounded-lg p-4">
          <div class="text-[#00c853] font-bold shrink-0 w-12">EMA</div>
          <div class="text-[#ccc]">Useful for shorter-term trend reading. MACD is EMA(12) − EMA(26), usually shown with a 9-period EMA of the MACD as its signal line. Reacts faster to price changes.</div>
        </div>
        <div class="flex gap-4 bg-[#0a0a0a] rounded-lg p-4">
          <div class="text-[#ff69b4] font-bold shrink-0 w-12">Kalman</div>
          <div class="text-[#ccc]">Useful for noisy series: it smooths without a fixed window and also tracks a slope. Its sensitivity is set by the Smoothing preset (Responsive, Balanced, Smooth), not re-tuned automatically.</div>
        </div>
      </div>
    </div>

    <h2 class="text-2xl font-bold text-white mt-8 mb-4">Try It Yourself in the Pipeline</h2>
    <p>
      Open <NuxtLink to="/terminal/pipeline" class="text-[#00c853] hover:underline">Kalmate's Pipeline</NuxtLink> and build this setup in under 30 seconds:
    </p>
    <ol class="list-decimal pl-6 space-y-2">
      <li>Add a <strong class="text-white">Symbol</strong> node, set it to <code class="text-[#00c853]">AAPL</code></li>
      <li>Add a <strong class="text-white">Price Feed</strong> node, connect Symbol to it</li>
      <li>Add an <strong class="text-white">SMA</strong> node (period 20), connect Price Feed's Price Series to it</li>
      <li>Add a <strong class="text-white">Kalman Filter</strong>, connect Price Feed's Price Series to it</li>
      <li>Add a <strong class="text-white">Chart</strong> node: Price Series to Main Series, SMA to Overlay A, and the Kalman Smoothed output to Overlay B</li>
      <li>Compare the smoothed lines — see how each line lags the price by a different amount</li>
    </ol>
    <p class="mt-4">
      The Pipeline runs automatically as you build. Change the symbol to <code class="text-[#00c853]">BTC-USD</code> or any other ticker and watch both indicators update instantly.
    </p>
  </div>
</template>
