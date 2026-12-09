<template>
  <div class="prose prose-invert max-w-none text-[#ccc] leading-relaxed space-y-4">
    <p class="text-lg">
      Los indicadores técnicos te ayudan a describir la tendencia bajo el ruido del mercado. En esta guía repasaremos tres indicadores disponibles en el <NuxtLink to="/terminal/pipeline" class="text-[#00c853] hover:underline">Pipeline</NuxtLink> de Kalmate — y te mostraremos la matemática real con números reales.
    </p>

    <h2 class="text-2xl font-bold text-white mt-8 mb-4">Media móvil simple (SMA)</h2>
    <p>
      La SMA calcula el precio promedio dentro de una ventana fija. Cada día pesa lo mismo.
    </p>

    <div class="bg-[#111] border border-[#222] rounded-xl p-6 my-6">
      <h3 class="text-[#2979ff] text-sm font-mono tracking-widest mb-3">SMA(3) — PASO A PASO</h3>
      <p class="text-xs text-[#888] mb-3">Con cierres ilustrativos (números redondos, no datos reales de AAPL)</p>
      <div class="overflow-x-auto">
        <table class="text-xs w-full">
          <thead>
            <tr class="text-[#888] border-b border-[#222]">
              <th class="text-left py-2 pr-4">Día</th>
              <th class="text-right py-2 pr-4">Cierre</th>
              <th class="text-right py-2 pr-4">SMA(3)</th>
              <th class="text-left py-2 pl-4 text-[#555]">Cálculo</th>
            </tr>
          </thead>
          <tbody class="text-[#ccc]">
            <tr class="border-b border-[#1a1a1a]">
              <td class="py-2 pr-4">1</td>
              <td class="text-right py-2 pr-4">100</td>
              <td class="text-right py-2 pr-4 text-[#555]">—</td>
              <td class="text-left py-2 pl-4 text-[#555]">datos insuficientes</td>
            </tr>
            <tr class="border-b border-[#1a1a1a]">
              <td class="py-2 pr-4">2</td>
              <td class="text-right py-2 pr-4">102</td>
              <td class="text-right py-2 pr-4 text-[#555]">—</td>
              <td class="text-left py-2 pl-4 text-[#555]">datos insuficientes</td>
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
      La SMA suaviza las fluctuaciones diarias. El día 5 el precio saltó a 105, pero la SMA solo subió a 103: se retrasa porque promedia los últimos 3 días con el mismo peso.
    </p>

    <h2 class="text-2xl font-bold text-white mt-8 mb-4">Media móvil exponencial (EMA)</h2>
    <p>
      La EMA da más peso a los precios recientes, por lo que responde más rápido. La fórmula usa un multiplicador: <strong class="text-white">Multiplicador = 2 ÷ (período + 1)</strong>.
    </p>

    <div class="bg-[#111] border border-[#222] rounded-xl p-6 my-6">
      <h3 class="text-[#2979ff] text-sm font-mono tracking-widest mb-3">EMA(3) — LOS MISMOS DATOS, RESPUESTA MÁS RÁPIDA</h3>
      <p class="text-xs text-[#888] mb-3">Multiplicador de la EMA para período 3: 2 ÷ (3 + 1) = 0.5</p>
      <div class="overflow-x-auto">
        <table class="text-xs w-full">
          <thead>
            <tr class="text-[#888] border-b border-[#222]">
              <th class="text-left py-2 pr-4">Día</th>
              <th class="text-right py-2 pr-4">Cierre</th>
              <th class="text-right py-2 pr-4">EMA(3)</th>
              <th class="text-left py-2 pl-4 text-[#555]">Fórmula</th>
            </tr>
          </thead>
          <tbody class="text-[#ccc]">
            <tr class="border-b border-[#1a1a1a]">
              <td class="py-2 pr-4">1</td>
              <td class="text-right py-2 pr-4">100</td>
              <td class="text-right py-2 pr-4 text-[#555]">—</td>
              <td class="text-left py-2 pl-4 text-[#555]">semilla con la SMA</td>
            </tr>
            <tr class="border-b border-[#1a1a1a]">
              <td class="py-2 pr-4">2</td>
              <td class="text-right py-2 pr-4">102</td>
              <td class="text-right py-2 pr-4 text-[#555]">—</td>
              <td class="text-left py-2 pl-4 text-[#555]">semilla con la SMA</td>
            </tr>
            <tr class="border-b border-[#1a1a1a]">
              <td class="py-2 pr-4">3</td>
              <td class="text-right py-2 pr-4">101</td>
              <td class="text-right py-2 pr-4 text-[#00c853]">101.00</td>
              <td class="text-left py-2 pl-4">semilla = SMA = 101.00</td>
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
      Fíjate en la diferencia del día 5: SMA = 103.00 frente a EMA = 103.50. La EMA reaccionó más rápido porque le dio al último precio (105) un peso de 50% en vez de 33%. La contrapartida: la EMA sigue más de cerca los movimientos recientes, así que también reacciona más al ruido.
    </p>

    <h2 class="text-2xl font-bold text-white mt-8 mb-4">Filtro de Kalman — suavizado ponderado por incertidumbre</h2>
    <p>
      El filtro de Kalman es un algoritmo recursivo que estima el precio "real" filtrando el ruido. A diferencia de la SMA y la EMA, que usan ventanas fijas, el filtro de Kalman <strong class="text-white">pondera cada precio nuevo según la incertidumbre de su estimación actual</strong>. El nodo de Kalmate modela el logaritmo del precio como un nivel más una pendiente; el ajuste Suavizado fija cuánto ruido espera, así que no vuelve a estimar la volatilidad cuando cambia el mercado.
    </p>

    <div class="bg-[#0a0a0a] border border-[#222] rounded-xl p-4 my-6 font-mono text-xs">
      <div class="text-[#888] mb-2">// Nodo Filtro de Kalman — tendencia lineal local sobre ln(precio)</div>
      <div class="text-[#ccc]">state = { level, slope }</div>
      <div class="text-[#ccc]">predict: level[t|t-1] = level[t-1] + slope[t-1]</div>
      <div class="text-[#ccc]">update: level[t] = level[t|t-1] + KalmanGain × (ln price[t] - level[t|t-1])</div>
      <div class="text-[#888] mt-2">// El ajuste Suavizado fija la razón q entre ruido del proceso y de medición</div>
      <div class="text-[#ccc]">{ reactivo: 0.05, equilibrado: 0.005, suave: 0.0005 }</div>
    </div>

    <p>
      En el Pipeline de Kalmate, el nodo Filtro de Kalman entrega: el <strong class="text-white">precio suavizado</strong> (su estimación del nivel subyacente), la <strong class="text-white">desviación %</strong> (qué tan lejos está el precio de ese nivel) y una <strong class="text-white">posición vs tendencia</strong> (+1 cuando el precio está bajo el nivel, -1 cuando está sobre él). Es especialmente útil en mercados ruidosos donde la SMA y la EMA dan lecturas inconsistentes.
    </p>

    <div class="bg-[#111] border border-[#222] rounded-xl p-6 my-6">
      <h3 class="text-[#00c853] text-sm font-mono tracking-widest mb-3">SMA VS EMA VS KALMAN — CUÁNDO USAR CADA UNA</h3>
      <div class="space-y-4 text-sm">
        <div class="flex gap-4 bg-[#0a0a0a] rounded-lg p-4">
          <div class="text-[#2979ff] font-bold shrink-0 w-12">SMA</div>
          <div class="text-[#ccc]">Ideal para identificar la dirección de la tendencia de largo plazo. Cuando la SMA(50) cruza por encima o por debajo de la SMA(200) se habla de "cruz dorada" o "cruz de la muerte"; describe un cambio de tendencia pasado y no predice el siguiente.</div>
        </div>
        <div class="flex gap-4 bg-[#0a0a0a] rounded-lg p-4">
          <div class="text-[#00c853] font-bold shrink-0 w-12">EMA</div>
          <div class="text-[#ccc]">Útil para leer tendencias de plazo más corto. El MACD es EMA(12) − EMA(26), y suele mostrarse con una EMA de 9 periodos del MACD como línea de señal. Reacciona más rápido a los cambios de precio.</div>
        </div>
        <div class="flex gap-4 bg-[#0a0a0a] rounded-lg p-4">
          <div class="text-[#ff69b4] font-bold shrink-0 w-12">Kalman</div>
          <div class="text-[#ccc]">Útil para series ruidosas: suaviza sin una ventana fija y además sigue una pendiente. Su sensibilidad la fija el ajuste Suavizado (Reactivo, Equilibrado, Suave); no se reajusta sola.</div>
        </div>
      </div>
    </div>

    <h2 class="text-2xl font-bold text-white mt-8 mb-4">Pruébalo tú mismo en el Pipeline</h2>
    <p>
      Abre el <NuxtLink to="/terminal/pipeline" class="text-[#00c853] hover:underline">Pipeline de Kalmate</NuxtLink> y arma esta configuración en menos de 30 segundos:
    </p>
    <ol class="list-decimal pl-6 space-y-2">
      <li>Agrega un nodo <strong class="text-white">Símbolo</strong> y defínelo como <code class="text-[#00c853]">AAPL</code></li>
      <li>Agrega un nodo <strong class="text-white">Fuente de precios</strong> y conéctale el Símbolo</li>
      <li>Agrega un nodo <strong class="text-white">SMA</strong> (período 20) y conéctale la Serie de precios de la Fuente de precios</li>
      <li>Agrega un <strong class="text-white">Filtro de Kalman</strong> y conéctale la Serie de precios de la Fuente de precios</li>
      <li>Agrega un nodo <strong class="text-white">Gráfico</strong>: Serie de precios a Serie principal, SMA a Superposición A y la salida Suavizado del Kalman a Superposición B</li>
      <li>Compara las líneas suavizadas — observa cuánto se retrasa cada línea respecto del precio</li>
    </ol>
    <p class="mt-4">
      El Pipeline se ejecuta automáticamente a medida que lo armas. Cambia el símbolo a <code class="text-[#00c853]">BTC-USD</code> o a cualquier otro ticker y mira cómo se actualizan ambos indicadores al instante.
    </p>
  </div>
</template>
