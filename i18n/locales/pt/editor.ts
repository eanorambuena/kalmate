export default {
  "running": "Executando…",
  "generate": "Gerar com IA",
  "describe": "Descreva um pipeline e gere-o com IA",
  "orTemplate": "Ou comece a partir de um modelo",
  "templateHint": "Carregue um pipeline pronto e depois mude o símbolo ou as configurações. Ou adicione nós pela barra lateral.",
  "connectHint": "Arraste de uma saída para uma entrada para conectar · Selecione um nó ou conexão e pressione Backspace para excluir",
  "hasNodes": "Sua tela já tem nós",
  "replaceHint": "Substitua o pipeline atual (é possível desfazer) ou adicione o novo ao lado.",
  "addNext": "Adicionar ao lado",
  "replaced": "Pipeline substituído.",
  "inputs": "Entradas",
  "outputs": "Saídas",
  "replace": "Substituir",
  "undo": "Desfazer",
  "search": "Buscar nós",
  "eraser": "Modo borracha: clique em nós ou conexões para excluí-los",
  "tutorial": "Ver tutorial",
  "run": "Executar",
  "generateTitle": "Gerar pipeline com IA",
  "saveLoad": "Salvar/carregar pipelines",
  "dismiss": "Fechar",
  "clearConfirm": "Excluir todos os nós e conexões?",
  "groups": {
    "input": "Entrada",
    "process": "Processamento",
    "output": "Saída",
    "pro": "Pro"
  },
  "portTypes": {
    "any": "qualquer",
    "symbol": "símbolo",
    "price": "preço",
    "series": "série",
    "signal": "sinal",
    "scalar": "número"
  },
  "noMatch": "Nenhum nó corresponde a \"{query}\".",
  "updated": "Atualizado {time}",
  "errors": "{n} erro | {n} erros",
  "nodesBtn": "Nós",
  "clearAll": "Limpar tudo",
  "auto": "Auto",
  "pro": "Pro",
  "proNotice": "Este pipeline usa nós Pro: {nodes}.",
  "seo": {
    "title": "Pipeline de dados e editor visual de nós | Kalmate",
    "description": "Crie pipelines visuais de dados financeiros com o editor de nós do Kalmate. Conecte indicadores como SMA, EMA, filtros de Kalman e Z-Score, rebaseie ativos para compará-los e adicione valor justo ou previsões arrastando e soltando. Sem programar.",
    "keywords": "pipeline kalmate, pipeline financeiro, editor visual de nós, pipeline de dados finanças, arrastar e soltar, indicadores técnicos, SMA, EMA, filtro de Kalman, finanças sem código",
    "ogDescription": "Crie pipelines visuais de dados financeiros com o editor de nós do Kalmate. Conecte indicadores como SMA, EMA, filtros de Kalman e Z-Score, e compare ativos arrastando e soltando.",
    "twitterTitle": "Pipeline | Kalmate",
    "twitterDescription": "Crie e execute pipelines visuais de análise no Kalmate."
  },
  "templates": {
    "price-and-trend": {
      "name": "Preço e tendência",
      "description": "O preço de uma ação com sua linha de tendência suavizada por um filtro de Kalman."
    },
    "forecast": {
      "name": "Previsão",
      "description": "O preço com uma banda de previsão de 30 dias e o retorno esperado nesse horizonte."
    },
    "valuation": {
      "name": "Avaliação",
      "description": "O preço frente a uma referência de valuation construída com os P/L e P/VP históricos da própria empresa. É um ponto de referência, não uma previsão. Apenas tickers listados nos EUA."
    },
    "compare-two-assets": {
      "name": "Comparar dois ativos",
      "description": "Duas ações rebaseadas para 100 no início do ano, para comparar seus movimentos em um único gráfico."
    }
  }
}
