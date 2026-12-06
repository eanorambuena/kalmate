<template>
  <div class="prose prose-invert max-w-none text-[#ccc] leading-relaxed space-y-4">
    <p class="text-lg">
      Os indicadores técnicos ajudam a extrair sinal do ruído do mercado. Neste guia vamos passar por três indicadores disponíveis no <NuxtLink to="/terminal/pipeline" class="text-[#00c853] hover:underline">Pipeline</NuxtLink> da Kalmate — e mostrar a matemática por trás deles com números reais.
    </p>

    <h2 class="text-2xl font-bold text-white mt-8 mb-4">Média móvel simples (SMA)</h2>
    <p>
      A SMA calcula o preço médio dentro de uma janela fixa. Cada dia tem o mesmo peso.
    </p>

    <div class="bg-[#111] border border-[#222] rounded-xl p-6 my-6">
      <h3 class="text-[#2979ff] text-sm font-mono tracking-widest mb-3">SMA(3) — PASSO A PASSO</h3>
      <p class="text-xs text-[#888] mb-3">Com fechamentos de exemplo de uma semana típica da AAPL</p>
      <div class="overflow-x-auto">
        <table class="text-xs w-full">
          <thead>
            <tr class="text-[#888] border-b border-[#222]">
              <th class="text-left py-2 pr-4">Dia</th>
              <th class="text-right py-2 pr-4">Fechamento</th>
              <th class="text-right py-2 pr-4">SMA(3)</th>
              <th class="text-left py-2 pl-4 text-[#555]">Cálculo</th>
            </tr>
          </thead>
          <tbody class="text-[#ccc]">
            <tr class="border-b border-[#1a1a1a]">
              <td class="py-2 pr-4">1</td>
              <td class="text-right py-2 pr-4">100</td>
              <td class="text-right py-2 pr-4 text-[#555]">—</td>
              <td class="text-left py-2 pl-4 text-[#555]">dados insuficientes</td>
            </tr>
            <tr class="border-b border-[#1a1a1a]">
              <td class="py-2 pr-4">2</td>
              <td class="text-right py-2 pr-4">102</td>
              <td class="text-right py-2 pr-4 text-[#555]">—</td>
              <td class="text-left py-2 pl-4 text-[#555]">dados insuficientes</td>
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
      A SMA suaviza as oscilações diárias. No dia 5 o preço saltou para 105, mas a SMA subiu só até 103: ela fica atrasada porque faz a média dos últimos 3 dias com o mesmo peso.
    </p>

    <h2 class="text-2xl font-bold text-white mt-8 mb-4">Média móvel exponencial (EMA)</h2>
    <p>
      A EMA dá mais peso aos preços recentes e por isso responde mais rápido. A fórmula usa um multiplicador: <strong class="text-white">Multiplicador = 2 ÷ (período + 1)</strong>.
    </p>

    <div class="bg-[#111] border border-[#222] rounded-xl p-6 my-6">
      <h3 class="text-[#2979ff] text-sm font-mono tracking-widest mb-3">EMA(3) — MESMOS DADOS, RESPOSTA MAIS RÁPIDA</h3>
      <p class="text-xs text-[#888] mb-3">Multiplicador da EMA para período 3: 2 ÷ (3 + 1) = 0.5</p>
      <div class="overflow-x-auto">
        <table class="text-xs w-full">
          <thead>
            <tr class="text-[#888] border-b border-[#222]">
              <th class="text-left py-2 pr-4">Dia</th>
              <th class="text-right py-2 pr-4">Fechamento</th>
              <th class="text-right py-2 pr-4">EMA(3)</th>
              <th class="text-left py-2 pl-4 text-[#555]">Fórmula</th>
            </tr>
          </thead>
          <tbody class="text-[#ccc]">
            <tr class="border-b border-[#1a1a1a]">
              <td class="py-2 pr-4">1</td>
              <td class="text-right py-2 pr-4">100</td>
              <td class="text-right py-2 pr-4 text-[#555]">—</td>
              <td class="text-left py-2 pl-4 text-[#555]">semente com a SMA</td>
            </tr>
            <tr class="border-b border-[#1a1a1a]">
              <td class="py-2 pr-4">2</td>
              <td class="text-right py-2 pr-4">102</td>
              <td class="text-right py-2 pr-4 text-[#555]">—</td>
              <td class="text-left py-2 pl-4 text-[#555]">semente com a SMA</td>
            </tr>
            <tr class="border-b border-[#1a1a1a]">
              <td class="py-2 pr-4">3</td>
              <td class="text-right py-2 pr-4">101</td>
              <td class="text-right py-2 pr-4 text-[#00c853]">101.00</td>
              <td class="text-left py-2 pl-4">semente = SMA = 101.00</td>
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
      Repare na diferença do dia 5: SMA = 103.00 contra EMA = 103.50. A EMA reagiu mais rápido porque deu ao último preço (105) um peso de 50% em vez de 33%. Por isso a EMA costuma ser preferida na análise de curto prazo.
    </p>

    <h2 class="text-2xl font-bold text-white mt-8 mb-4">Filtro de Kalman — suavização adaptativa</h2>
    <p>
      O filtro de Kalman é um algoritmo recursivo que estima o preço "verdadeiro" filtrando o ruído. Diferente da SMA e da EMA, que usam janelas fixas, o filtro de Kalman <strong class="text-white">se adapta à volatilidade automaticamente</strong>.
    </p>

    <div class="bg-[#0a0a0a] border border-[#222] rounded-xl p-4 my-6 font-mono text-xs">
      <div class="text-[#888] mb-2">// Filtro de Kalman — modelo de 2 fatores de Schwartz-Smith</div>
      <div class="text-[#ccc]">state = { trend, cycle }</div>
      <div class="text-[#ccc]">predict: trend[t] = phi × trend[t-1] + noise</div>
      <div class="text-[#ccc]">update: state[t] = predict + KalmanGain × (price - predict)</div>
      <div class="text-[#888] mt-2">// Parâmetros padrão na Kalmate</div>
      <div class="text-[#ccc]">{ phi: 0.9, mu: 0.0001, sigmaChi: 0.02, sigmaXi: 0.005 }</div>
    </div>

    <p>
      No Pipeline da Kalmate, o nó Filtro de Kalman entrega: o <strong class="text-white">preço suavizado</strong> (a estimativa do nível subjacente), o <strong class="text-white">desvio %</strong> (a que distância o preço está desse nível) e um <strong class="text-white">sinal</strong> (+1 quando o preço está abaixo do nível, -1 quando está acima). É especialmente útil em mercados ruidosos, onde a SMA e a EMA dão sinais inconsistentes.
    </p>

    <div class="bg-[#111] border border-[#222] rounded-xl p-6 my-6">
      <h3 class="text-[#00c853] text-sm font-mono tracking-widest mb-3">SMA VS EMA VS KALMAN — QUANDO USAR CADA UMA</h3>
      <div class="space-y-4 text-sm">
        <div class="flex gap-4 bg-[#0a0a0a] rounded-lg p-4">
          <div class="text-[#2979ff] font-bold shrink-0 w-12">SMA</div>
          <div class="text-[#ccc]">Ideal para identificar a direção da tendência de longo prazo. Use SMA(50) e SMA(200) para os clássicos sinais de "cruz dourada" e "cruz da morte".</div>
        </div>
        <div class="flex gap-4 bg-[#0a0a0a] rounded-lg p-4">
          <div class="text-[#00c853] font-bold shrink-0 w-12">EMA</div>
          <div class="text-[#ccc]">Ideal para a análise de curto prazo. Use EMA(12) e EMA(26) para o cruzamento do MACD. Reage mais rápido às mudanças de preço.</div>
        </div>
        <div class="flex gap-4 bg-[#0a0a0a] rounded-lg p-4">
          <div class="text-[#ff69b4] font-bold shrink-0 w-12">Kalman</div>
          <div class="text-[#ccc]">Ideal para mercados voláteis ou instáveis em que você precisa de uma suavização adaptativa. O filtro de Kalman ajusta a própria sensibilidade automaticamente conforme as condições do mercado.</div>
        </div>
      </div>
    </div>

    <h2 class="text-2xl font-bold text-white mt-8 mb-4">Experimente você mesmo no Pipeline</h2>
    <p>
      Abra o <NuxtLink to="/terminal/pipeline" class="text-[#00c853] hover:underline">Pipeline da Kalmate</NuxtLink> e monte esta configuração em menos de 30 segundos:
    </p>
    <ol class="list-decimal pl-6 space-y-2">
      <li>Adicione um nó <strong class="text-white">Símbolo</strong> e defina-o como <code class="text-[#00c853]">AAPL</code></li>
      <li>Adicione um nó <strong class="text-white">Fonte de preços</strong> e conecte o Símbolo a ele</li>
      <li>Adicione um nó <strong class="text-white">SMA</strong> (período 20) e conecte a Série de preços da Fonte de preços a ele</li>
      <li>Adicione um <strong class="text-white">Filtro de Kalman</strong> e conecte a Série de preços da Fonte de preços a ele</li>
      <li>Adicione um nó <strong class="text-white">Gráfico</strong>: Série de preços em Série principal, SMA em Sobreposição A e a saída Suavizado do Kalman em Sobreposição B</li>
      <li>Compare as linhas suavizadas — veja como o Kalman se adapta enquanto a SMA fica atrasada</li>
    </ol>
    <p class="mt-4">
      O Pipeline é executado automaticamente conforme você monta. Troque o símbolo por <code class="text-[#00c853]">BTC-USD</code> ou qualquer outro ticker e veja os dois indicadores se atualizarem na hora.
    </p>
  </div>
</template>
