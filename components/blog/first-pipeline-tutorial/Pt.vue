<template>
  <div class="prose prose-invert max-w-none text-[#ccc] leading-relaxed space-y-4">
    <p class="text-lg">
      O <NuxtLink to="/terminal/pipeline" class="text-[#00c853] hover:underline">Pipeline</NuxtLink> da Kalmate permite criar fluxos de dados visuais conectando nós, sem escrever código. Neste tutorial você vai montar um pipeline que carrega o histórico de preços da AAPL, suaviza os dados com um Filtro de Kalman e mostra o resultado em um gráfico.
    </p>

    <div class="bg-[#111] border border-[#222] rounded-xl p-6 my-8">
      <h3 class="text-[#00c853] text-sm font-mono tracking-widest mb-3">O QUE VOCÊ VAI CONSTRUIR</h3>
      <div class="flex items-center gap-2 text-sm text-[#ccc] flex-wrap">
        <span class="bg-[#2979ff]/20 border border-[#2979ff]/30 px-3 py-1 rounded">Símbolo</span>
        <span class="text-[#555]">→</span>
        <span class="bg-[#2979ff]/20 border border-[#2979ff]/30 px-3 py-1 rounded">Fonte de preços</span>
        <span class="text-[#555]">→</span>
        <span class="bg-[#00c853]/20 border border-[#00c853]/30 px-3 py-1 rounded">Filtro de Kalman</span>
        <span class="text-[#555]">→</span>
        <span class="bg-[#ff69b4]/20 border border-[#ff69b4]/30 px-3 py-1 rounded">Gráfico</span>
      </div>
      <p class="text-[#888] text-xs mt-3">Resultado: um gráfico de preços com o nível suavizado desenhado sobre os fechamentos reais.</p>
    </div>

    <h2 class="text-2xl font-bold text-white mt-8 mb-4">Passo 1: Abra o editor de Pipeline</h2>
    <p>Acesse <NuxtLink to="/terminal/pipeline" class="text-[#00c853] hover:underline">/terminal/pipeline</NuxtLink>. Você verá uma tela em branco e uma paleta de nós agrupados em Entrada, Processamento e Saída.</p>

    <h2 class="text-2xl font-bold text-white mt-8 mb-4">Passo 2: Adicione um nó Símbolo</h2>
    <ol class="list-decimal pl-6 space-y-2">
      <li>Arraste <strong class="text-white">Símbolo</strong> do grupo Entrada para a tela.</li>
      <li>Clique no nó e defina o <strong>Ticker</strong> como <code class="bg-[#0a0a0a] px-1.5 py-0.5 rounded text-[#00c853] font-mono">AAPL</code>.</li>
    </ol>

    <h2 class="text-2xl font-bold text-white mt-8 mb-4">Passo 3: Adicione um nó Fonte de preços</h2>
    <p>A Fonte de preços busca o último preço e até 5 anos de histórico diário do símbolo. Ele tem três saídas: Preço, Série de preços e Série de candles. Este tutorial usa a Série de preços.</p>
    <ol class="list-decimal pl-6 space-y-2">
      <li>Arraste <strong class="text-white">Fonte de preços</strong> para a tela, à direita de Símbolo.</li>
      <li>Conecte a saída <strong>Símbolo</strong> do nó Símbolo à entrada <strong>Símbolo</strong> da Fonte de preços.</li>
    </ol>

    <h2 class="text-2xl font-bold text-white mt-8 mb-4">Passo 4: Adicione um nó Filtro de Kalman</h2>
    <p>O Filtro de Kalman estima o nível subjacente de uma série de preços ruidosa. Sua saída de desvio mostra a que distância o preço está desse nível.</p>
    <ol class="list-decimal pl-6 space-y-2">
      <li>Arraste <strong class="text-white">Filtro de Kalman</strong> para a tela, à direita da Fonte de preços.</li>
      <li>Conecte a saída <strong>Série de preços</strong> da Fonte de preços à entrada do Filtro de Kalman.</li>
      <li>Mantenha <strong>Suavização</strong> em <code class="bg-[#0a0a0a] px-1.5 py-0.5 rounded text-[#00c853] font-mono">Equilibrado</code>. Reativo acompanha o preço mais de perto; Suave fica mais atrasado e remove mais ruído.</li>
    </ol>

    <h2 class="text-2xl font-bold text-white mt-8 mb-4">Passo 5: Adicione um Gráfico</h2>
    <ol class="list-decimal pl-6 space-y-2">
      <li>Arraste <strong class="text-white">Gráfico</strong> do grupo Saída para a tela.</li>
      <li>Conecte a saída <strong>Série de preços</strong> da Fonte de preços à entrada <strong>Série principal</strong> do Gráfico.</li>
      <li>Conecte a saída <strong>Suavizado</strong> do Filtro de Kalman a <strong>Sobreposição A</strong>.</li>
    </ol>

    <h2 class="text-2xl font-bold text-white mt-8 mb-4">Passo 6: Execute o pipeline</h2>
    <p>Clique no botão <strong class="text-[#00c853]">▶ Executar</strong> na barra de ferramentas. Em poucos segundos:</p>
    <ul class="list-disc pl-6 space-y-2">
      <li>A Fonte de preços carrega o histórico da AAPL.</li>
      <li>O Filtro de Kalman entrega o nível suavizado e o desvio em relação a ele.</li>
      <li>O Gráfico desenha o preço com a linha suavizada por cima.</li>
    </ul>

    <div class="bg-[#111] border border-[#222] rounded-xl p-6 my-8">
      <h3 class="text-[#00c853] text-sm font-mono tracking-widest mb-3">DICA: teste as opções de suavização</h3>
      <p class="text-[#ccc] text-sm">Alterne <strong class="text-white">Suavização</strong> entre Reativo, Equilibrado e Suave e veja como a sobreposição acompanha o preço. O Filtro de Kalman adapta a estimativa aos dados, então você não precisa ajustar o ruído manualmente.</p>
    </div>

    <h2 class="text-2xl font-bold text-white mt-8 mb-4">E agora?</h2>
    <ul class="list-disc pl-6 space-y-2">
      <li>Adicione um nó <strong class="text-white">Z-Score</strong> depois da Fonte de preços para ver a que distância o preço está da sua própria média recente.</li>
      <li>Troque <strong class="text-white">Gráfico</strong> por <strong class="text-white">Gráfico de candles</strong> para ver candles de abertura, máxima, mínima e fechamento.</li>
      <li>Adicione um nó <strong class="text-white">Alerta</strong> para sinalizar quando um valor cruzar um limite. O alerta mostra seu estado no editor.</li>
      <li>Leia <NuxtLink to="/blog/advanced-pipeline-mean-reversion" class="text-[#00c853] hover:underline">Pipeline avançado: reversão à média com Z-Score e RSI</NuxtLink>.</li>
      <li>Veja <NuxtLink to="/blog/pipeline-nodes-reference" class="text-[#00c853] hover:underline">Os 21 nós do Pipeline explicados</NuxtLink>.</li>
    </ul>
  </div>
</template>
