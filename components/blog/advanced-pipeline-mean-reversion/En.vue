<template>
  <div class="doc">
    <p class="text-lg">
      In this advanced tutorial, you'll build a mean-reversion check for one asset. The Z-Score measures how far today's price sits from its own recent average, RSI measures momentum, and a Threshold check node reports when the Z-Score drops below your threshold.
    </p>

    <div class="doc-box">
      <p class="mb-3 text-lg font-extrabold text-ink">Pipeline flow</p>
      <div class="flex flex-wrap items-center gap-2 text-base">
        <span class="rounded-xl bg-panel px-3.5 py-2 font-bold text-ink">Symbol</span>
        <span class="text-mute">→</span>
        <span class="rounded-xl bg-panel px-3.5 py-2 font-bold text-ink">Price Feed</span>
        <span class="text-mute">→</span>
        <span class="rounded-xl bg-panel px-3.5 py-2 font-bold text-ink">Z-Score</span>
        <span class="text-mute">→</span>
        <span class="rounded-xl bg-panel px-3.5 py-2 font-bold text-ink">Threshold check</span>
      </div>
      <p class="mt-3 text-[0.9375rem] text-mute">RSI and Chart nodes sit beside the Z-Score to show momentum and the price history.</p>
    </div>

    <h2>What Is Mean Reversion?</h2>
    <p>Mean reversion assumes that prices tend to return toward their average over time. A Z-Score below -2 means the price is unusually low against its own recent history; above +2 means unusually high. RSI below 30 is read as oversold, above 70 as overbought. Neither is a guarantee: the pipeline only shows where the asset stands.</p>

    <h2>Step 1: Add Symbol and Price Feed</h2>
    <ol>
      <li>Open <NuxtLink to="/terminal/pipeline">/terminal/pipeline</NuxtLink>.</li>
      <li>Add a <strong>Symbol</strong> node and set its ticker to <code>AAPL</code>.</li>
      <li>Add a <strong>Price Feed</strong> node and connect Symbol's output to its input.</li>
    </ol>

    <h2>Step 2: Add Z-Score</h2>
    <p>The Z-Score compares the log price with its rolling mean and standard deviation over the window.</p>
    <ol>
      <li>Add a <strong>Z-Score</strong> node.</li>
      <li>Connect Price Feed's <strong>Price Series</strong> output to Z-Score's input.</li>
      <li>Keep the <strong>Window</strong> at <code>252</code> days (about one trading year).</li>
    </ol>

    <div class="doc-box text-base">
      <div class="text-mute mb-2">// Z-Score (window N)</div>
      <div class="text-soft">z = (log price - rolling mean of log price) / rolling std dev</div>
    </div>

    <h2>Step 3: Add RSI and a Chart</h2>
    <ol>
      <li>Add an <strong>RSI</strong> (free node) and connect Price Feed's Price Series to it.</li>
      <li>Keep <strong>Period</strong> at <code>14</code> (the standard).</li>
      <li>Add a <strong>Chart</strong> node. Connect Price Feed's Price Series to <strong>Main Series</strong>.</li>
      <li>Connect the RSI node's <strong>RSI Series</strong> output to an overlay. The chart draws it in a panel below the price.</li>
    </ol>

    <h2>Step 4: Add a Threshold check</h2>
    <ol>
      <li>Add a <strong>Threshold check</strong> node.</li>
      <li>Connect Z-Score's <strong>Z-Score</strong> output (the latest value) to the Threshold check's <strong>Value</strong> input.</li>
      <li>Set <strong>Trigger when</strong> to <code>Below threshold</code> and <strong>Threshold</strong> to <code>-2</code>.</li>
    </ol>

    <h2>Step 5: Run and Read the Result</h2>
    <ol>
      <li>Click <strong class="text-accent">▶ Run</strong>.</li>
      <li>The Z-Score node shows the latest value. The Threshold check shows <strong>Triggered</strong> when the value is below -2, and <strong>Watching</strong> otherwise.</li>
      <li>The Threshold check only reports the state inside the editor. It does not send notifications, so check the pipeline when you want an update.</li>
    </ol>

    <div class="doc-box">
      <h3 class="mb-3 text-lg font-extrabold text-ink">Tip: Check the Forecast Before Reading Too Much Into a Deviation</h3>
      <p class="text-base text-soft">Add a <strong>Forecast</strong> node to the Price Series and connect its Forecast output to the chart. The Skill vs No Change output shows how the chosen model did against the "no change" forecast on this asset's own past. If skill is near zero, the model has no edge here.</p>
    </div>

    <h2>Tuning Your Strategy</h2>
    <ul>
      <li><strong>Shorten the Z-Score window</strong> (e.g., 60) to react to shorter swings, at the cost of more noise.</li>
      <li><strong>Combine signals</strong> with a Weighted Average node: connect RSI and Z-Score to its inputs and display the result. RSI runs from 0 to 100 and the Z-Score usually from about -3 to +3, so put them on a common scale first (for example (RSI - 50) / 10 with Math nodes) or RSI will dominate the average.</li>
      <li><strong>Compare with a reference</strong> using Compare to Reference, for example against a fair value or a target price, to label the price as Undervalued or Overvalued within a tolerance band.</li>
    </ul>

    <div class="doc-box text-base">
      <div class="text-mute mb-2">// Pipeline nodes used in this tutorial</div>
      <div class="text-soft">[</div>
      <div class="text-soft ml-4">{ "type": "symbolInput", "data": { "symbol": "AAPL" } },</div>
      <div class="text-soft ml-4">{ "type": "priceFeed", "data": {} },</div>
      <div class="text-soft ml-4">{ "type": "zScore", "data": { "window": 252 } },</div>
      <div class="text-soft ml-4">{ "type": "rsiIndicator", "data": { "period": 14 } },</div>
      <div class="text-soft ml-4">{ "type": "chartOutput", "data": {} },</div>
      <div class="text-soft ml-4">{ "type": "alertOutput", "data": { "condition": "below", "threshold": -2 } }</div>
      <div class="text-soft">]</div>
    </div>

    <p class="mt-8">
      Check the complete <NuxtLink to="/blog/pipeline-nodes-reference">Pipeline Node Reference</NuxtLink> for all 21 node types.
    </p>
  </div>
</template>
