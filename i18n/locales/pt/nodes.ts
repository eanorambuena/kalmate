export default {
  "currencyInput": {
    "label": "Moeda",
    "description": "Escolha duas moedas (ex.: USD para CLP) para montar o ticker da taxa de câmbio. Conecte à Fonte de preços para obter o histórico da taxa.",
    "outputs": {
      "symbol": "Símbolo"
    }
  },
  "scalarInput": {
    "label": "Número",
    "description": "Um número constante (peso, limite, coeficiente) para usar em cálculos.",
    "outputs": {
      "scalar": "Número"
    },
    "fields": {
      "value": "Valor"
    }
  },
  "symbolInput": {
    "label": "Símbolo",
    "description": "O ticker a analisar (ex.: AAPL, GOOGL). Comece aqui em qualquer pipeline de ações.",
    "outputs": {
      "symbol": "Símbolo"
    },
    "fields": {
      "symbol": "Ticker"
    }
  },
  "priceFeed": {
    "label": "Fonte de preços",
    "description": "Busca o último preço e até 5 anos de histórico diário de um símbolo. É a fonte de todos os dados de preço.",
    "inputs": {
      "symbol": "Símbolo"
    },
    "outputs": {
      "price": "Preço",
      "priceSeries": "Série de preços",
      "candleSeries": "Série de candles"
    }
  },
  "smaIndicator": {
    "label": "SMA",
    "description": "Média móvel simples: a média dos últimos N fechamentos. Use para ver a direção geral da tendência. Os primeiros N-1 dias não têm valor e ficam de fora.",
    "inputs": {
      "priceSeries": "Série de preços"
    },
    "outputs": {
      "smaSeries": "SMA"
    },
    "fields": {
      "period": "Período (dias)"
    }
  },
  "emaIndicator": {
    "label": "EMA",
    "description": "Média móvel exponencial: como a SMA, mas dá mais peso aos preços recentes e reage mais rápido. Use para perceber antes as mudanças de tendência. Os primeiros N-1 dias não têm valor e ficam de fora.",
    "inputs": {
      "priceSeries": "Série de preços"
    },
    "outputs": {
      "emaSeries": "EMA"
    },
    "fields": {
      "period": "Período (dias)"
    }
  },
  "rsiIndicator": {
    "label": "RSI",
    "description": "Índice de força relativa (Wilder): momentum em uma escala de 0 a 100. Acima de 70 costuma ser lido como sobrecompra e abaixo de 30 como sobrevenda.",
    "inputs": {
      "priceSeries": "Série de preços"
    },
    "outputs": {
      "rsiValue": "RSI",
      "rsiSeries": "Série RSI"
    },
    "fields": {
      "period": "Período (dias)"
    }
  },
  "forecastNode": {
    "label": "Previsão",
    "description": "Projeta o preço com o modelo escolhido e uma banda de 95%. O veredito indica se esse modelo superou a previsão de «sem mudança» no passado desta série; é uma estimativa, não um sinal de trading.",
    "inputs": {
      "priceSeries": "Série de preços"
    },
    "outputs": {
      "forecastSeries": "Previsão",
      "expectedReturn": "Retorno esperado",
      "skill": "Habilidade vs. sem mudança"
    },
    "fields": {
      "model": "Modelo",
      "steps": "Horizonte (dias)"
    },
    "options": {
      "auto": "Automático (melhor combinação)",
      "drift": "Tendência (drift)",
      "ar": "Autorregressivo (AR)",
      "meanReversion": "Reversão à média (Kalman)"
    }
  },
  "kalmanFilter": {
    "label": "Filtro de Kalman",
    "description": "Suaviza o preço com um filtro de Kalman de tendência local para estimar seu nível subjacente. O desvio é quanto o preço se afasta desse nível; o sinal é +1 quando o preço está abaixo e -1 quando está acima.",
    "inputs": {
      "priceSeries": "Série de preços"
    },
    "outputs": {
      "smoothed": "Suavizado",
      "deviation": "Desvio %",
      "signal": "Sinal"
    },
    "fields": {
      "smoothing": "Suavização"
    },
    "options": {
      "responsive": "Reativo",
      "balanced": "Equilibrado",
      "smooth": "Suave"
    }
  },
  "zScore": {
    "label": "Z-Score",
    "description": "Quantos desvios padrão o preço logarítmico está de sua própria média móvel na janela. Abaixo de -2 está barato em relação ao próprio histórico; acima de +2, caro.",
    "inputs": {
      "priceSeries": "Série de preços"
    },
    "outputs": {
      "zSeries": "Série Z-Score",
      "zScore": "Z-Score"
    },
    "fields": {
      "window": "Janela (dias)"
    }
  },
  "normalize": {
    "label": "Rebasear para 100",
    "description": "Rebaseia o preço para 100 no início da janela escolhida, para comparar ativos com preços diferentes. Também informa a variação na janela.",
    "inputs": {
      "priceSeries": "Série de preços"
    },
    "outputs": {
      "normalized": "Série rebaseada",
      "changePct": "Variação %"
    },
    "fields": {
      "window": "Janela"
    },
    "options": {
      "ALL": "TUDO"
    }
  },
  "fundamentals": {
    "label": "Fundamentos",
    "description": "Fundamentos da empresa (LPA, valor patrimonial e fluxo de caixa livre por ação, lucro líquido) como eram conhecidos publicamente em uma data. Deixe a data vazia para o dado mais recente. Apenas tickers listados nos EUA.",
    "inputs": {
      "symbol": "Símbolo"
    },
    "outputs": {
      "eps": "LPA (12M)",
      "bookValuePerShare": "Valor patrimonial / ação",
      "freeCashFlowPerShare": "FCL / ação",
      "netIncome": "Lucro líquido (12M)",
      "freeCashFlow": "Fluxo de caixa livre",
      "shares": "Ações em circulação",
      "coverage": "Cobertura"
    },
    "fields": {
      "asOf": "Na data (opcional)"
    }
  },
  "fairValue": {
    "label": "Valor justo",
    "description": "Uma referência de valuation, não uma previsão: aplica os múltiplos P/L e P/VP históricos da própria empresa ao lucro e ao valor patrimonial atuais. O potencial é a diferença entre essa estimativa e o preço atual; não foi demonstrado que preveja retornos futuros. Apenas tickers listados nos EUA.",
    "inputs": {
      "symbol": "Símbolo",
      "priceSeries": "Série de preços"
    },
    "outputs": {
      "fairValue": "Valor justo",
      "upsidePct": "Potencial %",
      "pe": "P/L (12M)",
      "pb": "P/VP",
      "fairValueSeries": "Série de valor justo"
    }
  },
  "compareReference": {
    "label": "Comparar com referência",
    "description": "Rotula o preço como Subvalorizado ou Sobrevalorizado em relação a uma referência (valor justo, uma meta, outro preço) dentro de uma faixa de tolerância, com a diferença percentual. Apenas descritivo: não é uma recomendação de compra nem de venda.",
    "inputs": {
      "priceSeries": "Série de preços",
      "reference": "Valor de referência"
    },
    "outputs": {
      "undervalued": "Subvalorizado",
      "overvalued": "Sobrevalorizado",
      "diffPct": "Diferença %",
      "label": "Posição"
    },
    "fields": {
      "band": "Tolerância (%)"
    }
  },
  "mathOp": {
    "label": "Matemática",
    "description": "Combina dois valores com +, -, × ou ÷. Funciona com números, arrays e séries temporais (as séries são alinhadas por data).",
    "inputs": {
      "operandA": "A",
      "operandB": "B"
    },
    "outputs": {
      "scalar": "Resultado"
    },
    "fields": {
      "op": "Operação"
    }
  },
  "portfolioInput": {
    "label": "Média ponderada",
    "description": "Média ponderada de várias entradas, como sinais de diferentes indicadores. Cada entrada tem um peso; o peso padrão é 1.",
    "inputs": {
      "in0": "Entrada 1",
      "in1": "Entrada 2"
    },
    "outputs": {
      "scalar": "Média ponderada"
    }
  },
  "newsOutput": {
    "label": "Notícias",
    "description": "Busca as últimas manchetes do símbolo e pontua o tom; valores mais altos são lidos como mais positivos. Serve como contexto ao lado do preço, não como sinal por si só.",
    "inputs": {
      "symbol": "Símbolo"
    },
    "outputs": {
      "sentiment": "Sentimento",
      "count": "Artigos"
    }
  },
  "chartOutput": {
    "label": "Gráfico",
    "description": "Plota as séries conectadas em um gráfico de linhas com eixo de datas. Conecte o preço como série principal e os indicadores ou previsões como sobreposições.",
    "inputs": {
      "mainSeries": "Série principal",
      "overlayA": "Sobreposição A",
      "overlayB": "Sobreposição B",
      "overlayC": "Sobreposição C"
    }
  },
  "candleChart": {
    "label": "Gráfico de candles",
    "description": "Gráfico de candles japoneses com abertura, máxima, mínima e fechamento. As sobreposições são desenhadas sobre os candles, alinhadas por data.",
    "inputs": {
      "candleSeries": "Série de candles",
      "overlayA": "Sobreposição A",
      "overlayB": "Sobreposição B",
      "overlayC": "Sobreposição C"
    }
  },
  "display": {
    "label": "Visor",
    "description": "Mostra um único valor: um número formatado conforme sua unidade, ou texto. Conecte a saída de um indicador, cálculo ou entrada.",
    "inputs": {
      "value": "Valor"
    }
  },
  "alertOutput": {
    "label": "Alerta",
    "description": "Compara um valor com um limite e informa se o alerta foi acionado (acima ou abaixo do limite que você definir).",
    "inputs": {
      "value": "Valor"
    },
    "fields": {
      "condition": "Acionar quando",
      "threshold": "Limite"
    },
    "options": {
      "above": "Acima do limite",
      "below": "Abaixo do limite"
    }
  }
}
