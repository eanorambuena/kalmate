<template>
  <div class="prose prose-invert max-w-none text-[#ccc] leading-relaxed space-y-4">
    <p class="text-lg">
      O Pipeline da Kalmate tem <strong class="text-white">21 tipos de nó</strong> em 3 categorias: <strong class="text-[#2979ff]">Entrada</strong> (4), <strong class="text-[#00c853]">Processamento</strong> (13) e <strong class="text-[#ff69b4]">Saída</strong> (4). Este guia explica cada nó: o que faz, suas entradas, saídas e parâmetros.
    </p>

    <h2 class="text-2xl font-bold text-white mt-8 mb-4">Grátis vs Pro</h2>
    <p>Os nós <strong class="text-[#00c853]">Grátis</strong> (17 tipos) cobrem o básico: símbolos, preços, filtro de Kalman, z-score, rebase, fundamentos, valor justo, gráficos e visualização.</p>
    <p>Os nós <strong class="text-[#ff69b4]">Pro</strong> (4 tipos) acrescentam SMA, EMA, RSI e Previsão. USD 9.99 uma única vez, para sempre.</p>

    <div class="bg-[#111] border border-[#222] rounded-xl p-6 my-8">
      <h3 class="text-[#2979ff] text-sm font-mono tracking-widest mb-3">NÓS DE ENTRADA</h3>
      <div class="space-y-4">
        <div class="bg-[#0a0a0a] rounded-xl p-4 border border-[#222]">
          <p class="text-white font-bold text-sm">1. Moeda <span class="text-[#00c853] font-normal">(Grátis)</span></p>
          <p class="text-[#ccc] text-xs mt-1">Escolha duas moedas (por exemplo, USD para CLP). Conecte-o à Fonte de preços para obter o histórico da taxa de câmbio.</p>
          <p class="text-[#888] text-xs mt-2"><span class="text-white">Entradas:</span> nenhuma. <span class="text-white">Saídas:</span> Símbolo. <span class="text-white">Parâmetros:</span> moedas De e Para (padrão USD para CLP).</p>
        </div>
        <div class="bg-[#0a0a0a] rounded-xl p-4 border border-[#222]">
          <p class="text-white font-bold text-sm">2. Número <span class="text-[#00c853] font-normal">(Grátis)</span></p>
          <p class="text-[#ccc] text-xs mt-1">Um número constante, como um peso, um limite ou um coeficiente, para usar nos cálculos.</p>
          <p class="text-[#888] text-xs mt-2"><span class="text-white">Entradas:</span> nenhuma. <span class="text-white">Saídas:</span> Número. <span class="text-white">Parâmetros:</span> Valor (padrão 1).</p>
        </div>
        <div class="bg-[#0a0a0a] rounded-xl p-4 border border-[#222]">
          <p class="text-white font-bold text-sm">3. Símbolo <span class="text-[#00c853] font-normal">(Grátis)</span></p>
          <p class="text-[#ccc] text-xs mt-1">O ticker que você quer analisar, como AAPL ou GOOGL. Comece por aqui em qualquer pipeline de ações.</p>
          <p class="text-[#888] text-xs mt-2"><span class="text-white">Entradas:</span> nenhuma. <span class="text-white">Saídas:</span> Símbolo. <span class="text-white">Parâmetros:</span> Ticker (padrão AAPL).</p>
        </div>
        <div class="bg-[#0a0a0a] rounded-xl p-4 border border-[#222]">
          <p class="text-white font-bold text-sm">4. Fonte de preços <span class="text-[#00c853] font-normal">(Grátis)</span></p>
          <p class="text-[#ccc] text-xs mt-1">Busca o último preço e até 5 anos de histórico diário de um símbolo. É a fonte de todos os dados de preço.</p>
          <p class="text-[#888] text-xs mt-2"><span class="text-white">Entradas:</span> Símbolo. <span class="text-white">Saídas:</span> Preço, Série de preços, Série de candles. <span class="text-white">Parâmetros:</span> nenhum.</p>
        </div>
      </div>
    </div>

    <div class="bg-[#111] border border-[#222] rounded-xl p-6 my-8">
      <h3 class="text-[#00c853] text-sm font-mono tracking-widest mb-3">NÓS DE PROCESSAMENTO</h3>
      <div class="space-y-4">
        <div class="bg-[#0a0a0a] rounded-xl p-4 border border-[#222]">
          <p class="text-white font-bold text-sm">5. SMA <span class="text-[#ff69b4] font-normal">(Pro)</span></p>
          <p class="text-[#ccc] text-xs mt-1">Média móvel simples: a média dos últimos N fechamentos. Mostra a direção geral da tendência. Os primeiros N-1 dias não têm valor e ficam de fora.</p>
          <p class="text-[#888] text-xs mt-2"><span class="text-white">Entradas:</span> Série de preços. <span class="text-white">Saídas:</span> SMA (série). <span class="text-white">Parâmetros:</span> Período (dias) (de 2 a 400, padrão 20).</p>
        </div>
        <div class="bg-[#0a0a0a] rounded-xl p-4 border border-[#222]">
          <p class="text-white font-bold text-sm">6. EMA <span class="text-[#ff69b4] font-normal">(Pro)</span></p>
          <p class="text-[#ccc] text-xs mt-1">Média móvel exponencial: como a SMA, mas dá mais peso aos preços recentes, então reage mais rápido às mudanças de tendência. Os primeiros N-1 dias ficam de fora.</p>
          <p class="text-[#888] text-xs mt-2"><span class="text-white">Entradas:</span> Série de preços. <span class="text-white">Saídas:</span> EMA (série). <span class="text-white">Parâmetros:</span> Período (dias) (de 2 a 400, padrão 20).</p>
        </div>
        <div class="bg-[#0a0a0a] rounded-xl p-4 border border-[#222]">
          <p class="text-white font-bold text-sm">7. RSI <span class="text-[#ff69b4] font-normal">(Pro)</span></p>
          <p class="text-[#ccc] text-xs mt-1">Índice de força relativa (Wilder): momentum em uma escala de 0 a 100. Acima de 70 costuma ser lido como sobrecompra e abaixo de 30 como sobrevenda.</p>
          <p class="text-[#888] text-xs mt-2"><span class="text-white">Entradas:</span> Série de preços. <span class="text-white">Saídas:</span> RSI (último valor), Série RSI. <span class="text-white">Parâmetros:</span> Período (dias) (de 2 a 100, padrão 14).</p>
        </div>
        <div class="bg-[#0a0a0a] rounded-xl p-4 border border-[#222]">
          <p class="text-white font-bold text-sm">8. Previsão <span class="text-[#ff69b4] font-normal">(Pro)</span></p>
          <p class="text-[#ccc] text-xs mt-1">Projeta o preço para frente com o modelo escolhido e uma faixa de 95%. Também informa como esse modelo se saiu contra a previsão de &quot;sem mudança&quot; no próprio passado deste ativo. É uma estimativa, não um sinal de trading nem uma promessa de retorno.</p>
          <p class="text-[#888] text-xs mt-2"><span class="text-white">Entradas:</span> Série de preços. <span class="text-white">Saídas:</span> Previsão (série com faixa), Retorno esperado, Habilidade vs. sem mudança. <span class="text-white">Parâmetros:</span> Modelo (Automático (melhor combinação), Tendência (drift), Autorregressivo (AR), Reversão à média (Kalman); padrão Automático (melhor combinação)) e Horizonte (dias) (de 5 a 252, padrão 30).</p>
        </div>
        <div class="bg-[#0a0a0a] rounded-xl p-4 border border-[#222]">
          <p class="text-white font-bold text-sm">9. Filtro de Kalman <span class="text-[#00c853] font-normal">(Grátis)</span></p>
          <p class="text-[#ccc] text-xs mt-1">Suaviza o preço com um filtro de Kalman de tendência local para estimar seu nível subjacente. O desvio indica a que distância o preço está desse nível; o sinal é +1 quando o preço está abaixo do nível e -1 quando está acima.</p>
          <p class="text-[#888] text-xs mt-2"><span class="text-white">Entradas:</span> Série de preços. <span class="text-white">Saídas:</span> Suavizado (série), Desvio % (série), Sinal. <span class="text-white">Parâmetros:</span> Suavização (Reativo, Equilibrado padrão, Suave).</p>
        </div>
        <div class="bg-[#0a0a0a] rounded-xl p-4 border border-[#222]">
          <p class="text-white font-bold text-sm">10. Z-Score <span class="text-[#00c853] font-normal">(Grátis)</span></p>
          <p class="text-[#ccc] text-xs mt-1">Quantos desvios padrão o logaritmo do preço está da sua própria média móvel. Abaixo de -2 está barato em relação ao próprio histórico; acima de +2, caro.</p>
          <p class="text-[#888] text-xs mt-2"><span class="text-white">Entradas:</span> Série de preços. <span class="text-white">Saídas:</span> Série Z-Score, Z-Score (último valor). <span class="text-white">Parâmetros:</span> Janela (dias) (de 20 a 1260, padrão 252).</p>
        </div>
        <div class="bg-[#0a0a0a] rounded-xl p-4 border border-[#222]">
          <p class="text-white font-bold text-sm">11. Rebasear para 100 <span class="text-[#00c853] font-normal">(Grátis)</span></p>
          <p class="text-[#ccc] text-xs mt-1">Leva o preço à base 100 no início da janela escolhida, para comparar em um mesmo gráfico ativos com preços diferentes. Também informa a variação na janela.</p>
          <p class="text-[#888] text-xs mt-2"><span class="text-white">Entradas:</span> Série de preços. <span class="text-white">Saídas:</span> Série rebaseada, Variação %. <span class="text-white">Parâmetros:</span> Janela: 1M, 3M, 6M, 1A (padrão), 2A ou TUDO.</p>
        </div>
        <div class="bg-[#0a0a0a] rounded-xl p-4 border border-[#222]">
          <p class="text-white font-bold text-sm">12. Fundamentos <span class="text-[#00c853] font-normal">(Grátis)</span></p>
          <p class="text-[#ccc] text-xs mt-1">Fundamentos da empresa (LPA, valor patrimonial e fluxo de caixa livre por ação, lucro líquido, cobertura) como eram publicamente conhecidos em uma determinada data. Apenas tickers listados nos EUA.</p>
          <p class="text-[#888] text-xs mt-2"><span class="text-white">Entradas:</span> Símbolo. <span class="text-white">Saídas:</span> LPA (12M), Valor patrimonial / ação, FCL / ação, Lucro líquido (12M), Fluxo de caixa livre, Ações em circulação, Cobertura. <span class="text-white">Parâmetros:</span> Na data (opcional). Vazio significa a mais recente.</p>
        </div>
        <div class="bg-[#0a0a0a] rounded-xl p-4 border border-[#222]">
          <p class="text-white font-bold text-sm">13. Valor justo <span class="text-[#00c853] font-normal">(Grátis)</span></p>
          <p class="text-[#ccc] text-xs mt-1">Uma referência de avaliação: aplica os múltiplos históricos de P/L e P/VP da própria empresa ao lucro e ao valor patrimonial de hoje. O potencial compara essa estimativa com o preço atual. Não é uma previsão. Apenas tickers listados nos EUA.</p>
          <p class="text-[#888] text-xs mt-2"><span class="text-white">Entradas:</span> Símbolo, Série de preços. <span class="text-white">Saídas:</span> Valor justo, Potencial %, P/L (12M), P/VP, Série de valor justo. <span class="text-white">Parâmetros:</span> nenhum.</p>
        </div>
        <div class="bg-[#0a0a0a] rounded-xl p-4 border border-[#222]">
          <p class="text-white font-bold text-sm">14. Comparar com referência <span class="text-[#00c853] font-normal">(Grátis)</span></p>
          <p class="text-[#ccc] text-xs mt-1">Rotula o preço como Subvalorizado ou Sobrevalorizado em relação a uma referência (valor justo, uma meta ou outro preço) dentro de uma faixa de tolerância, com a diferença percentual. É apenas descritivo, não uma recomendação de compra nem de venda.</p>
          <p class="text-[#888] text-xs mt-2"><span class="text-white">Entradas:</span> Série de preços, Valor de referência. <span class="text-white">Saídas:</span> Subvalorizado (sinal), Sobrevalorizado (sinal), Diferença %, Posição. <span class="text-white">Parâmetros:</span> Tolerância (%) (de 0 a 50, padrão 2).</p>
        </div>
        <div class="bg-[#0a0a0a] rounded-xl p-4 border border-[#222]">
          <p class="text-white font-bold text-sm">15. Matemática <span class="text-[#00c853] font-normal">(Grátis)</span></p>
          <p class="text-[#ccc] text-xs mt-1">Combina dois valores com +, -, × ou ÷. Funciona com números, arrays e séries temporais (as séries são alinhadas por data).</p>
          <p class="text-[#888] text-xs mt-2"><span class="text-white">Entradas:</span> A, B (qualquer). <span class="text-white">Saídas:</span> Resultado. <span class="text-white">Parâmetros:</span> Operação (+, -, ×, ÷).</p>
        </div>
        <div class="bg-[#0a0a0a] rounded-xl p-4 border border-[#222]">
          <p class="text-white font-bold text-sm">16. Média ponderada <span class="text-[#00c853] font-normal">(Grátis)</span></p>
          <p class="text-[#ccc] text-xs mt-1">Média ponderada de várias entradas, como sinais de diferentes indicadores. Comece com duas entradas e adicione mais conforme precisar.</p>
          <p class="text-[#888] text-xs mt-2"><span class="text-white">Entradas:</span> Entrada 1, Entrada 2, ... (qualquer). <span class="text-white">Saídas:</span> Média ponderada. <span class="text-white">Parâmetros:</span> Peso por entrada (padrão 1).</p>
        </div>
        <div class="bg-[#0a0a0a] rounded-xl p-4 border border-[#222]">
          <p class="text-white font-bold text-sm">17. Notícias <span class="text-[#00c853] font-normal">(Grátis)</span></p>
          <p class="text-[#ccc] text-xs mt-1">Busca as últimas manchetes do símbolo e pontua o tom delas; valores mais altos indicam um tom mais positivo. Serve de contexto ao lado do preço, não como sinal isolado.</p>
          <p class="text-[#888] text-xs mt-2"><span class="text-white">Entradas:</span> Símbolo. <span class="text-white">Saídas:</span> Sentimento, Artigos. <span class="text-white">Parâmetros:</span> nenhum.</p>
        </div>
      </div>
    </div>

    <div class="bg-[#111] border border-[#222] rounded-xl p-6 my-8">
      <h3 class="text-[#ff69b4] text-sm font-mono tracking-widest mb-3">NÓS DE SAÍDA</h3>
      <div class="space-y-4">
        <div class="bg-[#0a0a0a] rounded-xl p-4 border border-[#222]">
          <p class="text-white font-bold text-sm">18. Gráfico <span class="text-[#00c853] font-normal">(Grátis)</span></p>
          <p class="text-[#ccc] text-xs mt-1">Desenha as séries conectadas em um gráfico de linhas com eixo de datas. Conecte o preço como série principal; indicadores, previsões e valor justo vão nas sobreposições. Séries de escala secundária, como RSI e Z-Score, são desenhadas em um painel abaixo.</p>
          <p class="text-[#888] text-xs mt-2"><span class="text-white">Entradas:</span> Série principal, Sobreposição A, Sobreposição B, Sobreposição C. <span class="text-white">Saídas:</span> nenhuma. <span class="text-white">Parâmetros:</span> nenhum.</p>
        </div>
        <div class="bg-[#0a0a0a] rounded-xl p-4 border border-[#222]">
          <p class="text-white font-bold text-sm">19. Gráfico de candles <span class="text-[#00c853] font-normal">(Grátis)</span></p>
          <p class="text-[#ccc] text-xs mt-1">Gráfico de candlesticks japoneses com abertura, máxima, mínima e fechamento. As sobreposições são desenhadas sobre os candles, alinhadas por data.</p>
          <p class="text-[#888] text-xs mt-2"><span class="text-white">Entradas:</span> Série de candles, Sobreposição A, Sobreposição B, Sobreposição C. <span class="text-white">Saídas:</span> nenhuma. <span class="text-white">Parâmetros:</span> nenhum.</p>
        </div>
        <div class="bg-[#0a0a0a] rounded-xl p-4 border border-[#222]">
          <p class="text-white font-bold text-sm">20. Visor <span class="text-[#00c853] font-normal">(Grátis)</span></p>
          <p class="text-[#ccc] text-xs mt-1">Mostra um único valor: um número formatado pela sua unidade, ou texto. Conecte a saída de um indicador, de um cálculo ou de uma entrada.</p>
          <p class="text-[#888] text-xs mt-2"><span class="text-white">Entradas:</span> Valor (qualquer). <span class="text-white">Saídas:</span> nenhuma. <span class="text-white">Parâmetros:</span> nenhum.</p>
        </div>
        <div class="bg-[#0a0a0a] rounded-xl p-4 border border-[#222]">
          <p class="text-white font-bold text-sm">21. Alerta <span class="text-[#00c853] font-normal">(Grátis)</span></p>
          <p class="text-[#ccc] text-xs mt-1">Compara um valor com um limite e informa se o alerta está Acionado ou Monitorando. Apenas mostra o resultado no editor; não envia notificações.</p>
          <p class="text-[#888] text-xs mt-2"><span class="text-white">Entradas:</span> Valor (qualquer). <span class="text-white">Saídas:</span> nenhuma. <span class="text-white">Parâmetros:</span> Acionar quando (Acima do limite ou Abaixo do limite; padrão Acima do limite) e Limite (padrão 0).</p>
        </div>
      </div>
    </div>

    <h2 class="text-2xl font-bold text-white mt-8 mb-4">Guia rápido de decisão</h2>
    <div class="bg-[#111] border border-[#222] rounded-xl p-6 my-6">
      <div class="space-y-3 text-sm [&>p]:flex [&>p]:gap-2">
        <p><span class="text-[#2979ff] font-bold min-w-[24px]">→</span><strong class="text-white min-w-[110px]">Acompanhar um preço:</strong><span class="text-[#ccc]">Símbolo → Fonte de preços → Gráfico</span></p>
        <p><span class="text-[#2979ff] font-bold min-w-[24px]">→</span><strong class="text-white min-w-[110px]">Suavizar dados com ruído:</strong><span class="text-[#ccc]">Símbolo → Fonte de preços → Filtro de Kalman (Suavizado) → sobreposição do Gráfico</span></p>
        <p><span class="text-[#2979ff] font-bold min-w-[24px]">→</span><strong class="text-white min-w-[110px]">Acompanhar a tendência:</strong><span class="text-[#ccc]">Símbolo → Fonte de preços → SMA ou EMA → Gráfico</span></p>
        <p><span class="text-[#2979ff] font-bold min-w-[24px]">→</span><strong class="text-white min-w-[110px]">Identificar preços esticados:</strong><span class="text-[#ccc]">Símbolo → Fonte de preços → Z-Score → Alerta (acionar abaixo de -2)</span></p>
        <p><span class="text-[#2979ff] font-bold min-w-[24px]">→</span><strong class="text-white min-w-[110px]">Comparar dois ativos:</strong><span class="text-[#ccc]">Símbolo → Fonte de preços → Rebasear para 100, para cada ativo, em um mesmo Gráfico</span></p>
        <p><span class="text-[#2979ff] font-bold min-w-[24px]">→</span><strong class="text-white min-w-[110px]">Verificar a avaliação:</strong><span class="text-[#ccc]">Símbolo e Fonte de preços → Valor justo → Visor (Potencial %)</span></p>
        <p><span class="text-[#2979ff] font-bold min-w-[24px]">→</span><strong class="text-white min-w-[110px]">Projetar o preço:</strong><span class="text-[#ccc]">Fonte de preços → Previsão → sobreposição do Gráfico, e Retorno esperado → Visor</span></p>
        <p><span class="text-[#2979ff] font-bold min-w-[24px]">→</span><strong class="text-white min-w-[110px]">Combinar sinais:</strong><span class="text-[#ccc]">RSI e Z-Score → Média ponderada → Visor</span></p>
      </div>
    </div>

    <p class="mt-8">
      Pronto para construir? <NuxtLink to="/terminal/pipeline" class="text-[#00c853] hover:underline">Abra o editor de Pipeline</NuxtLink>. Se ainda não fez isso, comece pelo <NuxtLink to="/blog/first-pipeline-tutorial" class="text-[#00c853] hover:underline">tutorial para iniciantes</NuxtLink>.
    </p>
  </div>
</template>
