<template>
  <div class="prose prose-invert max-w-none text-[#ccc] leading-relaxed space-y-4">
    <p class="text-lg">
      Um terminal financeiro reúne dados de mercado em tempo real, análises e ferramentas em uma única interface. Terminais profissionais como o Bloomberg Terminal custam <strong class="text-white">mais de US$ 24.000 por ano</strong> por usuário.
    </p>

    <p>
      A Kalmate oferece as mesmas capacidades básicas — cotações ao vivo, gráficos, acompanhamento de carteira, screener e alertas — direto no seu navegador, com <strong class="text-white">custo zero</strong> e sem precisar de cadastro.
    </p>

    <div class="bg-[#111] border border-[#222] rounded-xl p-6 my-8">
      <h3 class="text-[#00c853] text-sm font-mono tracking-widest mb-3">COMPARAÇÃO DE CUSTOS</h3>
      <div class="grid grid-cols-2 gap-4 text-sm">
        <div class="bg-[#0a0a0a] rounded-lg p-4 border border-[#222]">
          <div class="text-[#888] mb-1">Bloomberg Terminal</div>
          <div class="text-white text-2xl font-bold">$24,000</div>
          <div class="text-[#888] text-xs">por ano, por usuário</div>
        </div>
        <div class="bg-[#0a0a0a] rounded-lg p-4 border border-[#00c853]/30">
          <div class="text-[#888] mb-1">Kalmate</div>
          <div class="text-[#00c853] text-2xl font-bold">$0</div>
          <div class="text-[#888] text-xs">para sempre, usuários ilimitados</div>
        </div>
      </div>
    </div>

    <h2 class="text-2xl font-bold text-white mt-8 mb-4">Que dados a Kalmate cobre?</h2>
    <p>
      A Kalmate acompanha <strong class="text-white">29 símbolos principais</strong> em <strong class="text-white">6 classes de ativos</strong> já de saída, com busca completa de milhares de outros pelo Yahoo Finance:
    </p>

    <div class="bg-[#111] border border-[#222] rounded-xl p-6 my-6">
      <div class="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
        <div>
          <h4 class="text-[#2979ff] font-bold mb-2">Ações</h4>
          <div class="text-[#ccc] space-y-1">
            <div>SPY, QQQ, AAPL, MSFT, GOOGL, AMZN, NVDA, META, TSLA</div>
          </div>
        </div>
        <div>
          <h4 class="text-[#2979ff] font-bold mb-2">Índices</h4>
          <div class="text-[#ccc] space-y-1">
            <div>S&P 500 (^GSPC), NASDAQ (^IXIC), DOW (^DJI), NIKKEI 225 (^N225)</div>
          </div>
        </div>
        <div>
          <h4 class="text-[#2979ff] font-bold mb-2">Câmbio e títulos</h4>
          <div class="text-[#ccc] space-y-1">
            <div>USD/EUR, USD/CLP, USD/BRL, US 10Y (^TNX), US 30Y (^TYX), US 5Y (^FVX)</div>
          </div>
        </div>
        <div>
          <h4 class="text-[#2979ff] font-bold mb-2">Commodities e cripto</h4>
          <div class="text-[#ccc] space-y-1">
            <div>Ouro (GC=F), Prata (SI=F), Petróleo bruto (CL=F), Bitcoin (BTC-USD), Ethereum (ETH-USD)</div>
          </div>
        </div>
      </div>
    </div>

    <h2 class="text-2xl font-bold text-white mt-8 mb-4">Experimente agora: veja a AAPL se mover em tempo real</h2>
    <p>
      Abra agora mesmo a <NuxtLink to="/terminal/stock/AAPL" class="text-[#00c853] hover:underline">página da AAPL na Kalmate</NuxtLink>. Você verá o preço atual, a variação do dia e um gráfico de candles com 6 intervalos de tempo (de 1d a 1a). O preço é atualizado a cada <strong class="text-white">30 segundos</strong>. Volte em alguns minutos e veja a mudança.
    </p>

    <div class="bg-[#0a0a0a] border border-[#222] rounded-xl p-4 my-6 font-mono text-xs">
      <div class="text-[#888] mb-2">// Fluxo de dados ao vivo</div>
      <div class="text-[#ccc]">Kalmate → Yahoo Finance → Cotação em tempo real → Seu navegador</div>
      <div class="text-[#888] mt-2">// Ciclo de atualização do cache</div>
      <div class="text-[#ccc]">Cotações: 30s | Histórico: 5min | Notícias: 5min | Busca: 10min</div>
    </div>

    <h2 class="text-2xl font-bold text-white mt-8 mb-4">Recursos principais, sem paywall</h2>
    <ul class="list-disc pl-6 space-y-2">
      <li><strong class="text-white">Painel de mercado</strong> — 6 categorias de ativos em uma única tela, com preços em tempo real, variação % e movimentos com código de cores</li>
      <li><strong class="text-white">Gráficos profissionais</strong> — Gráficos de candles com volume e 6 intervalos de tempo (1d/5d/1m/3m/6m/1a)</li>
      <li><strong class="text-white">Screener de ações</strong> — Busque e filtre milhares de instrumentos com 5 filtros prontos: Maiores altas, Maiores baixas, Ações de tecnologia, Dividendos, Crescimento</li>
      <li><strong class="text-white">Acompanhamento de carteira</strong> — Adicione posições e acompanhe o P&amp;L em tempo real, salvo localmente no seu navegador</li>
      <li><strong class="text-white">Alertas de preço</strong> — Defina limites acima ou abaixo, com consulta a cada 30 segundos e notificações do navegador</li>
      <li><strong class="text-white">Pipeline de dados</strong> — Editor visual de nós com 21 tipos em 3 categorias: entrada, processamento e saída</li>
    </ul>

    <h2 class="text-2xl font-bold text-white mt-8 mb-4">O Pipeline: o superpoder da Kalmate</h2>
    <p>
      Ao contrário dos terminais tradicionais, a Kalmate inclui um <NuxtLink to="/terminal/pipeline" class="text-[#00c853] hover:underline">pipeline de dados visual</NuxtLink> em que você conecta nós para criar análises sob medida. Arraste um <strong class="text-white">Símbolo</strong>, conecte-o a um <strong class="text-white">Fonte de preços</strong>, depois a um <strong class="text-white">Filtro de Kalman</strong> e a um <strong class="text-white">Gráfico</strong>, sem programar.
    </p>
    <p>
      17 tipos de nó são gratuitos e 4 nós pro (SMA, EMA, RSI, Previsão) trazem indicadores avançados e previsões.
    </p>

    <div class="bg-[#111] border border-[#222] rounded-xl p-6 my-6">
      <h3 class="text-[#00c853] text-sm font-mono tracking-widest mb-3">NÓS DO PIPELINE</h3>
      <div class="grid grid-cols-3 gap-3 text-xs">
        <div class="bg-[#0a0a0a] rounded-lg p-3 border border-[#2979ff]/30">
          <div class="text-[#2979ff] font-bold">Entrada</div>
          <div class="text-[#ccc] mt-1">Símbolo, Fonte de preços, Número, Moeda</div>
        </div>
        <div class="bg-[#0a0a0a] rounded-lg p-3 border border-[#00c853]/30">
          <div class="text-[#00c853] font-bold">Processamento</div>
          <div class="text-[#ccc] mt-1">Filtro de Kalman, Z-Score, Rebasear para 100, Fundamentos, Valor justo, Comparar com referência, SMA, EMA, RSI, Previsão, Matemática, Média ponderada, Notícias</div>
        </div>
        <div class="bg-[#0a0a0a] rounded-lg p-3 border border-[#ff69b4]/30">
          <div class="text-[#ff69b4] font-bold">Saída</div>
          <div class="text-[#ccc] mt-1">Gráfico, Gráfico de candles, Visor, Alerta</div>
        </div>
      </div>
    </div>

    <h2 class="text-2xl font-bold text-white mt-8 mb-4">Código aberto, grátis para sempre</h2>
    <p>
      A Kalmate é <a href="https://github.com/eanorambuena/kalmate" target="_blank" rel="noopener noreferrer" class="text-[#00c853] hover:underline">de código aberto no GitHub</a>. Foi feita com Nuxt 4, Vue 3 e Tailwind CSS e publicada no Cloudflare Pages. Sem contas, sem chaves de API, sem taxas escondidas.
    </p>
    <p>
      Pronto para explorar? <NuxtLink to="/terminal" class="text-[#00c853] hover:underline">Abra o terminal</NuxtLink> e comece a acompanhar os mercados hoje mesmo.
    </p>
  </div>
</template>
