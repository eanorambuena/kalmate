<template>
  <div class="prose prose-invert max-w-none text-[#ccc] leading-relaxed space-y-4">
    <p class="text-lg">
      Diversificar é distribuir os investimentos entre ativos que se comportam de maneiras diferentes. Quando as ações caem, os títulos costumam subir. Quando o dólar enfraquece, o ouro tende a se valorizar. O objetivo: retornos mais estáveis ao longo do tempo.
    </p>

    <div class="bg-[#111] border border-[#222] rounded-xl p-6 my-6">
      <h3 class="text-[#00c853] text-sm font-mono tracking-widest mb-4">CARTEIRA DIVERSIFICADA DE EXEMPLO</h3>
      <p class="text-xs text-[#888] mb-4">Acompanhe esta carteira ao vivo na <NuxtLink to="/terminal/portfolio" class="text-[#00c853] hover:underline">Carteira da Kalmate</NuxtLink></p>
      <div class="overflow-x-auto">
        <table class="text-xs w-full">
          <thead>
            <tr class="text-[#888] border-b border-[#222]">
              <th class="text-left py-2 pr-4">Ativo</th>
              <th class="text-left py-2 pr-4">Símbolo</th>
              <th class="text-right py-2 pr-4">Alocação</th>
              <th class="text-right py-2 pr-4">Cotas</th>
              <th class="text-left py-2 pl-4">Papel</th>
            </tr>
          </thead>
          <tbody class="text-[#ccc]">
            <tr class="border-b border-[#1a1a1a]">
              <td class="py-2 pr-4 font-bold text-white">ETF do S&P 500</td>
              <td class="py-2 pr-4 text-[#2979ff]">SPY</td>
              <td class="text-right py-2 pr-4">40%</td>
              <td class="text-right py-2 pr-4">10</td>
              <td class="text-left py-2 pl-4">Núcleo de ações dos EUA</td>
            </tr>
            <tr class="border-b border-[#1a1a1a]">
              <td class="py-2 pr-4 font-bold text-white">ETF do Nasdaq</td>
              <td class="py-2 pr-4 text-[#2979ff]">QQQ</td>
              <td class="text-right py-2 pr-4">15%</td>
              <td class="text-right py-2 pr-4">5</td>
              <td class="text-left py-2 pl-4">Exposição a tecnologia e crescimento</td>
            </tr>
            <tr class="border-b border-[#1a1a1a]">
              <td class="py-2 pr-4 font-bold text-white">Título do Tesouro dos EUA de 10 anos</td>
              <td class="py-2 pr-4 text-[#2979ff]">^TNX</td>
              <td class="text-right py-2 pr-4">20%</td>
              <td class="text-right py-2 pr-4">—</td>
              <td class="text-left py-2 pl-4">Proteção em renda fixa</td>
            </tr>
            <tr class="border-b border-[#1a1a1a]">
              <td class="py-2 pr-4 font-bold text-white">Ouro</td>
              <td class="py-2 pr-4 text-[#2979ff]">GC=F</td>
              <td class="text-right py-2 pr-4">10%</td>
              <td class="text-right py-2 pr-4">—</td>
              <td class="text-left py-2 pl-4">Proteção contra a inflação</td>
            </tr>
            <tr class="border-b border-[#1a1a1a]">
              <td class="py-2 pr-4 font-bold text-white">Petróleo bruto</td>
              <td class="py-2 pr-4 text-[#2979ff]">CL=F</td>
              <td class="text-right py-2 pr-4">5%</td>
              <td class="text-right py-2 pr-4">—</td>
              <td class="text-left py-2 pl-4">Diversificação em commodities</td>
            </tr>
            <tr class="border-b border-[#1a1a1a]">
              <td class="py-2 pr-4 font-bold text-white">Bitcoin</td>
              <td class="py-2 pr-4 text-[#2979ff]">BTC-USD</td>
              <td class="text-right py-2 pr-4">5%</td>
              <td class="text-right py-2 pr-4">—</td>
              <td class="text-left py-2 pl-4">Ativo alternativo</td>
            </tr>
            <tr>
              <td class="py-2 pr-4 font-bold text-white">Ethereum</td>
              <td class="py-2 pr-4 text-[#2979ff]">ETH-USD</td>
              <td class="text-right py-2 pr-4">5%</td>
              <td class="text-right py-2 pr-4">—</td>
              <td class="text-left py-2 pl-4">Ativo alternativo</td>
            </tr>
          </tbody>
        </table>
      </div>
      <div class="border-t border-[#222] mt-4 pt-4 text-xs text-[#888]">
        <span class="text-white">Alocação total:</span> 100% | Todos os símbolos podem ser acompanhados no Painel de mercado da Kalmate
      </div>
    </div>

    <h2 class="text-2xl font-bold text-white mt-8 mb-4">Passo 1: Ações núcleo (40%)</h2>
    <p>
      Comece com um ETF amplo de mercado. O <NuxtLink to="/terminal/stock/SPY" class="text-[#00c853] hover:underline">SPY</NuxtLink> acompanha o S&P 500 e dá exposição a 500 das maiores empresas dos EUA, de todos os setores. Na Kalmate você vê na hora o preço atual do SPY, as máximas e mínimas de 52 semanas, o volume e o valor de mercado.
    </p>

    <h2 class="text-2xl font-bold text-white mt-8 mb-4">Passo 2: Exposição a crescimento (15%)</h2>
    <p>
      O <NuxtLink to="/terminal/stock/QQQ" class="text-[#00c853] hover:underline">QQQ</NuxtLink> acompanha o Nasdaq-100, com forte peso em tecnologia: Apple, Microsoft, Nvidia, Meta, Google, Amazon, Tesla. Em 2026, a tecnologia continua puxando os retornos do mercado na era da IA. Use o <NuxtLink to="/terminal/screener" class="text-[#00c853] hover:underline">Screener</NuxtLink> da Kalmate com o filtro "Ações de tecnologia" para descobrir mais.
    </p>

    <h2 class="text-2xl font-bold text-white mt-8 mb-4">Passo 3: Títulos para dar estabilidade (20%)</h2>
    <p>
      Quando as ações caem, os títulos historicamente sobem. O <NuxtLink to="/terminal/stock/%5ETNX" class="text-[#00c853] hover:underline">rendimento do título do Tesouro dos EUA de 10 anos (^TNX)</NuxtLink> é a referência. Acompanhe-o ao lado do de 5 anos (^FVX) e do de 30 anos (^TYX) na seção de títulos da Kalmate. Em 2026, com os juros onde estão, uma alocação de 20% em títulos oferece uma proteção relevante contra quedas.
    </p>

    <div class="bg-[#111] border border-[#222] rounded-xl p-6 my-6">
      <h3 class="text-[#2979ff] text-sm font-mono tracking-widest mb-3">CORRELAÇÃO ENTRE ATIVOS EM 2026</h3>
      <div class="grid grid-cols-2 gap-4 text-sm">
        <div class="bg-[#0a0a0a] rounded-lg p-4">
          <div class="text-[#00c853] text-xs mb-1">Pares com baixa correlação</div>
          <div class="text-[#ccc]">Ações ↔ Títulos</div>
          <div class="text-[#ccc]">Ações ↔ Ouro</div>
          <div class="text-[#ccc]">Títulos ↔ Commodities</div>
        </div>
        <div class="bg-[#0a0a0a] rounded-lg p-4">
          <div class="text-[#888] text-xs mb-1">Pares com alta correlação</div>
          <div class="text-[#ccc]">SPY ↔ QQQ</div>
          <div class="text-[#ccc]">BTC ↔ ETH</div>
          <div class="text-[#ccc]">Ouro ↔ Prata</div>
        </div>
      </div>
    </div>

    <h2 class="text-2xl font-bold text-white mt-8 mb-4">Passo 4: Commodities (15%)</h2>
    <p>
      O ouro (<NuxtLink to="/terminal/stock/GC%3DF" class="text-[#00c853] hover:underline">GC=F</NuxtLink>) funciona como proteção contra a inflação e reserva de valor. A prata (<NuxtLink to="/terminal/stock/SI%3DF" class="text-[#00c853] hover:underline">SI=F</NuxtLink>) também tem demanda industrial. O petróleo bruto (<NuxtLink to="/terminal/stock/CL%3DF" class="text-[#00c853] hover:underline">CL=F</NuxtLink>) se move com a atividade econômica. Esses ativos muitas vezes andam na direção oposta à das ações. Acompanhe em tempo real os cinco símbolos de commodities da Kalmate.
    </p>

    <h2 class="text-2xl font-bold text-white mt-8 mb-4">Passo 5: Cripto (10%)</h2>
    <p>
      Bitcoin (<NuxtLink to="/terminal/stock/BTC-USD" class="text-[#00c853] hover:underline">BTC-USD</NuxtLink>) e Ethereum (<NuxtLink to="/terminal/stock/ETH-USD" class="text-[#00c853] hover:underline">ETH-USD</NuxtLink>) já são ativos alternativos consolidados. Em 2026, a adoção institucional continua crescendo. Limite as criptomoedas a 5-10% por causa da alta volatilidade — você pode monitorar as duas junto com a Solana (<NuxtLink to="/terminal/stock/SOL-USD" class="text-[#00c853] hover:underline">SOL-USD</NuxtLink>) na seção de cripto da Kalmate.
    </p>

    <div class="bg-[#0a0a0a] border border-[#222] rounded-xl p-4 my-6 font-mono text-xs">
      <div class="text-[#888] mb-2">// Como configurar na Kalmate</div>
      <div class="text-[#ccc]">1. Abra o <span class="text-[#00c853]">Painel de mercado</span> → confira as 6 categorias de ativos</div>
      <div class="text-[#ccc]">2. Abra a <span class="text-[#00c853]">Carteira</span> → adicione posições com símbolo, cotas e preço médio</div>
      <div class="text-[#ccc]">3. Abra os <span class="text-[#00c853]">Alertas</span> → defina alertas de preço para os seus limites de rebalanceamento</div>
      <div class="text-[#888] mt-2">// Os dados são atualizados a cada 30s. Tudo fica salvo localmente no seu navegador.</div>
    </div>

    <h2 class="text-2xl font-bold text-white mt-8 mb-4">Acompanhe tudo na Kalmate</h2>
    <p>
      A Kalmate cobre todas as classes de ativos mencionadas: 9 ações, 4 índices, 3 pares de câmbio, 4 títulos, 5 commodities e 4 símbolos de cripto — tudo em um único painel. Além disso, o screener encontra milhares de outros.
    </p>
    <p>
      Adicione posições, acompanhe o P&amp;L em tempo real, defina alertas para preços-alvo e use o Pipeline para criar análises sob medida. Sem cadastro, sem custo.
    </p>
    <p class="mt-6">
      <NuxtLink to="/terminal/portfolio" class="inline-flex items-center gap-2 bg-[#00c853] text-black font-bold px-6 py-3 rounded-lg hover:bg-[#00e060] transition-colors text-sm">
        COMEÇAR A ACOMPANHAR →
      </NuxtLink>
    </p>
  </div>
</template>
