<template>
  <div class="doc">
    <p class="text-lg">
      Kalmate's <NuxtLink to="/terminal/pipeline">Pipeline</NuxtLink> lets you build visual data workflows by connecting nodes, no code required. In this tutorial you'll build a pipeline that loads AAPL price history, smooths it with a Kalman Filter, and plots the result on a chart.
    </p>

    <div class="doc-box">
      <p class="mb-3 text-lg font-extrabold text-ink">What you'll build</p>
      <div class="flex flex-wrap items-center gap-2 text-base">
        <span class="rounded-xl bg-panel px-3.5 py-2 font-bold text-ink">Symbol</span>
        <span class="text-mute">→</span>
        <span class="rounded-xl bg-panel px-3.5 py-2 font-bold text-ink">Price Feed</span>
        <span class="text-mute">→</span>
        <span class="rounded-xl bg-panel px-3.5 py-2 font-bold text-ink">Kalman Filter</span>
        <span class="text-mute">→</span>
        <span class="rounded-xl bg-panel px-3.5 py-2 font-bold text-ink">Chart</span>
      </div>
      <p class="mt-3 text-[0.9375rem] text-mute">Result: a price chart with the smoothed level drawn over the actual closes.</p>
    </div>

    <h2>Step 1: Open the Pipeline Editor</h2>
    <p>Go to <NuxtLink to="/terminal/pipeline">/terminal/pipeline</NuxtLink>. You'll see some examples and the list of nodes, grouped as Input, Process and Output. On a phone, the Node button opens the list.</p>

    <h2>Step 2: Add a Symbol Node</h2>
    <ol>
      <li>Click <strong>Symbol</strong>, in the Input group, to add it.</li>
      <li>Click the node and set its <strong>Ticker</strong> to <code>AAPL</code>.</li>
    </ol>

    <h2>Step 3: Add a Price Feed Node</h2>
    <p>Price Feed fetches the latest price and up to 5 years of daily history for the symbol. It has three outputs: Price, Price Series and Candle Series. This tutorial uses Price Series.</p>
    <ol>
      <li>Add <strong>Price Feed</strong>. It appears to the right of the last one.</li>
      <li>Connect Symbol's <strong>Symbol</strong> output to Price Feed's <strong>Symbol</strong> input.</li>
    </ol>

    <h2>Step 4: Add a Kalman Filter Node</h2>
    <p>The Kalman Filter estimates the underlying level of a noisy price series. Its deviation output shows how far the price sits from that level.</p>
    <ol>
      <li>Add <strong>Kalman Filter</strong>. It appears to the right of the last one.</li>
      <li>Connect Price Feed's <strong>Price Series</strong> output to the Kalman Filter's input.</li>
      <li>Keep <strong>Smoothing</strong> at <code>Balanced</code>. Responsive follows the price more closely; Smooth lags more and removes more noise.</li>
    </ol>

    <h2>Step 5: Add a Chart</h2>
    <ol>
      <li>Click <strong>Chart</strong>, in the Output group, to add it.</li>
      <li>Connect Price Feed's <strong>Price Series</strong> output to the Chart's <strong>Main Series</strong> input.</li>
      <li>Connect the Kalman Filter's <strong>Smoothed</strong> output to <strong>Overlay A</strong>.</li>
    </ol>

    <h2>Step 6: See the result</h2>
    <p>There is nothing to press: the pipeline runs by itself when you change something. Within seconds:</p>
    <ul>
      <li>Price Feed loads the AAPL history.</li>
      <li>Kalman Filter outputs the smoothed level and the deviation from it.</li>
      <li>The Chart draws the price with the smoothed line over it.</li>
    </ul>

    <div class="doc-box">
      <h3 class="mb-3 text-lg font-extrabold text-ink">Tip: Try the Smoothing Options</h3>
      <p class="text-base text-soft">Switch <strong>Smoothing</strong> between Responsive, Balanced and Smooth and watch how the overlay follows the price. The Smoothing preset sets how much noise the Kalman Filter expects, so there are no other noise settings to tune.</p>
    </div>

    <h2>What's Next?</h2>
    <ul>
      <li>Add a <strong>Z-Score</strong> node after Price Feed to see how far the price sits from its own recent average.</li>
      <li>Swap <strong>Chart</strong> for <strong>Candle Chart</strong> to see open, high, low and close candles.</li>
      <li>Add a <strong>Threshold check</strong> node to flag when a value crosses a threshold. It shows its state in the editor.</li>
      <li>Read <NuxtLink to="/blog/advanced-pipeline-mean-reversion">Advanced Pipeline: Mean Reversion with Z-Score and RSI</NuxtLink>.</li>
      <li>See <NuxtLink to="/blog/pipeline-nodes-reference">All 21 Pipeline Nodes Explained</NuxtLink>.</li>
    </ul>
  </div>
</template>
