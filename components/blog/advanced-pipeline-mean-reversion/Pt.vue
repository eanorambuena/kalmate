<template>
  <div class="prose prose-invert max-w-none text-[#ccc] leading-relaxed space-y-4">
    <p class="text-lg">
      Neste tutorial avançado você vai montar uma verificação de reversão à média para um ativo. O Z-Score mede a que distância o preço de hoje está da sua própria média recente, o RSI mede o momentum e um nó Alerta avisa quando o Z-Score cai abaixo do seu limite.
    </p>

    <div class="bg-[#111] border border-[#222] rounded-xl p-6 my-8">
      <h3 class="text-[#00c853] text-sm font-mono tracking-widest mb-3">FLUXO DO PIPELINE</h3>
      <div class="flex items-center gap-2 text-sm text-[#ccc] flex-wrap">
        <span class="bg-[#2979ff]/20 border border-[#2979ff]/30 px-3 py-1 rounded">Símbolo</span>
        <span class="text-[#555]">→</span>
        <span class="bg-[#2979ff]/20 border border-[#2979ff]/30 px-3 py-1 rounded">Fonte de preços</span>
        <span class="text-[#555]">→</span>
        <span class="bg-[#00c853]/20 border border-[#00c853]/30 px-3 py-1 rounded">Z-Score</span>
        <span class="text-[#555]">→</span>
        <span class="bg-[#ff69b4]/20 border border-[#ff69b4]/30 px-3 py-1 rounded">Alerta</span>
      </div>
      <p class="text-[#888] text-xs mt-3">Os nós RSI e Gráfico ficam ao lado do Z-Score para mostrar o momentum e o histórico de preços.</p>
    </div>

    <h2 class="text-2xl font-bold text-white mt-8 mb-4">O que é reversão à média?</h2>
    <p>A reversão à média parte da ideia de que os preços tendem a voltar para a sua média ao longo do tempo. Um Z-Score abaixo de -2 indica que o preço está incomumente baixo em relação ao próprio histórico recente; acima de +2, incomumente alto. Um RSI abaixo de 30 é lido como sobrevenda e acima de 70 como sobrecompra. Nenhum deles é garantia: o pipeline apenas mostra onde o ativo está.</p>

    <h2 class="text-2xl font-bold text-white mt-8 mb-4">Passo 1: Adicione Símbolo e Fonte de preços</h2>
    <ol class="list-decimal pl-6 space-y-2">
      <li>Abra <NuxtLink to="/terminal/pipeline" class="text-[#00c853] hover:underline">/terminal/pipeline</NuxtLink>.</li>
      <li>Arraste um nó <strong class="text-white">Símbolo</strong> para a tela e defina o ticker como <code class="bg-[#0a0a0a] px-1.5 py-0.5 rounded text-[#00c853] font-mono">AAPL</code>.</li>
      <li>Arraste um nó <strong class="text-white">Fonte de preços</strong> e conecte a saída do Símbolo à entrada dele.</li>
    </ol>

    <h2 class="text-2xl font-bold text-white mt-8 mb-4">Passo 2: Adicione o Z-Score</h2>
    <p>O Z-Score compara o logaritmo do preço com a média móvel e o desvio padrão dentro da janela.</p>
    <ol class="list-decimal pl-6 space-y-2">
      <li>Arraste um nó <strong class="text-white">Z-Score</strong> para a tela.</li>
      <li>Conecte a saída <strong>Série de preços</strong> da Fonte de preços à entrada do Z-Score.</li>
      <li>Mantenha a <strong>Janela (dias)</strong> em <code class="bg-[#0a0a0a] px-1.5 py-0.5 rounded text-[#00c853] font-mono">252</code> dias (cerca de um ano de pregões).</li>
    </ol>

    <div class="bg-[#0a0a0a] border border-[#222] rounded-xl p-4 my-6 font-mono text-xs">
      <div class="text-[#888] mb-2">// Z-Score (janela N)</div>
      <div class="text-[#ccc]">z = (log do preço - média móvel do log do preço) / desvio padrão móvel</div>
    </div>

    <h2 class="text-2xl font-bold text-white mt-8 mb-4">Passo 3: Adicione o RSI e um Gráfico</h2>
    <ol class="list-decimal pl-6 space-y-2">
      <li>Arraste um nó <strong class="text-white">RSI</strong> (nó Pro) para a tela e conecte a ele a Série de preços da Fonte de preços.</li>
      <li>Mantenha o <strong>Período (dias)</strong> em <code class="bg-[#0a0a0a] px-1.5 py-0.5 rounded text-[#00c853] font-mono">14</code> (o padrão).</li>
      <li>Arraste um nó <strong class="text-white">Gráfico</strong>. Conecte a Série de preços da Fonte de preços a <strong>Série principal</strong>.</li>
      <li>Conecte a saída <strong>Série RSI</strong> do nó RSI a uma sobreposição. O gráfico a desenha em um painel abaixo do preço.</li>
    </ol>

    <h2 class="text-2xl font-bold text-white mt-8 mb-4">Passo 4: Adicione um Alerta</h2>
    <ol class="list-decimal pl-6 space-y-2">
      <li>Arraste um nó <strong class="text-white">Alerta</strong> para a tela.</li>
      <li>Conecte a saída <strong>Z-Score</strong> do nó Z-Score (o último valor) à entrada <strong>Valor</strong> do Alerta.</li>
      <li>Defina <strong>Acionar quando</strong> como <code class="bg-[#0a0a0a] px-1.5 py-0.5 rounded text-[#00c853] font-mono">Abaixo do limite</code> e <strong>Limite</strong> como <code class="bg-[#0a0a0a] px-1.5 py-0.5 rounded text-[#00c853] font-mono">-2</code>.</li>
    </ol>

    <h2 class="text-2xl font-bold text-white mt-8 mb-4">Passo 5: Execute e leia o resultado</h2>
    <ol class="list-decimal pl-6 space-y-2">
      <li>Clique em <strong class="text-[#00c853]">▶ Executar</strong>.</li>
      <li>O nó Z-Score mostra o último valor. O Alerta mostra <strong>Acionado</strong> quando o valor está abaixo de -2 e <strong>Monitorando</strong> nos demais casos.</li>
      <li>O Alerta apenas informa o estado dentro do editor. Ele não envia notificações, então confira o pipeline quando quiser uma atualização.</li>
    </ol>

    <div class="bg-[#111] border border-[#222] rounded-xl p-6 my-8">
      <h3 class="text-[#00c853] text-sm font-mono tracking-widest mb-3">DICA: confira a previsão antes de confiar em um sinal</h3>
      <p class="text-[#ccc] text-sm">Adicione um nó <strong class="text-white">Previsão</strong> à Série de preços e conecte a saída Previsão ao gráfico. A saída Habilidade vs. sem mudança mostra como o modelo escolhido se saiu contra a previsão de "sem mudança" no próprio passado deste ativo. Se a habilidade ficar perto de zero, o modelo não traz vantagem aqui.</p>
    </div>

    <h2 class="text-2xl font-bold text-white mt-8 mb-4">Ajustando sua estratégia</h2>
    <ul class="list-disc pl-6 space-y-2">
      <li><strong class="text-white">Encurte a janela do Z-Score</strong> (por exemplo, 60) para reagir a oscilações mais curtas, ao custo de mais ruído.</li>
      <li><strong class="text-white">Combine sinais</strong> com um nó Média ponderada: conecte o RSI e o Z-Score às entradas dele e mostre o resultado.</li>
      <li><strong class="text-white">Compare com uma referência</strong> usando Comparar com referência, por exemplo contra um valor justo ou um preço-alvo, para rotular o preço como Subvalorizado ou Sobrevalorizado dentro de uma faixa de tolerância.</li>
    </ul>

    <div class="bg-[#0a0a0a] border border-[#222] rounded-xl p-4 my-6 font-mono text-xs">
      <div class="text-[#888] mb-2">// Nós do pipeline usados neste tutorial</div>
      <div class="text-[#ccc]">[</div>
      <div class="text-[#ccc] ml-4">{ "type": "symbolInput", "data": { "symbol": "AAPL" } },</div>
      <div class="text-[#ccc] ml-4">{ "type": "priceFeed", "data": {} },</div>
      <div class="text-[#ccc] ml-4">{ "type": "zScore", "data": { "window": 252 } },</div>
      <div class="text-[#ccc] ml-4">{ "type": "rsiIndicator", "data": { "period": 14 } },</div>
      <div class="text-[#ccc] ml-4">{ "type": "chartOutput", "data": {} },</div>
      <div class="text-[#ccc] ml-4">{ "type": "alertOutput", "data": { "condition": "below", "threshold": -2 } }</div>
      <div class="text-[#ccc]">]</div>
    </div>

    <p class="mt-8">
      Confira a <NuxtLink to="/blog/pipeline-nodes-reference" class="text-[#00c853] hover:underline">Referência de nós do Pipeline</NuxtLink> com os 21 tipos de nó.
    </p>
  </div>
</template>
