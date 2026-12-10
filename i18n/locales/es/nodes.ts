export default {
  "currencyInput": {
    "label": "Moneda",
    "description": "Elige dos monedas (p. ej. USD a CLP) para armar el ticker de su tipo de cambio. Conéctalo a la Fuente de precios para obtener el historial de la tasa.",
    "outputs": {
      "symbol": "Símbolo"
    }
  },
  "scalarInput": {
    "label": "Número",
    "description": "Un número constante (peso, umbral, coeficiente) para usar en cálculos.",
    "outputs": {
      "scalar": "Número"
    },
    "fields": {
      "value": "Valor"
    }
  },
  "symbolInput": {
    "label": "Símbolo",
    "description": "El ticker a analizar (p. ej. AAPL, GOOGL). Empieza aquí en cualquier pipeline de acciones.",
    "outputs": {
      "symbol": "Símbolo"
    },
    "fields": {
      "symbol": "Ticker"
    }
  },
  "priceFeed": {
    "label": "Fuente de precios",
    "description": "Obtiene el último precio y hasta 5 años de historial diario de un símbolo. Es la fuente de todos los datos de precio.",
    "inputs": {
      "symbol": "Símbolo"
    },
    "outputs": {
      "price": "Precio",
      "priceSeries": "Serie de precios",
      "candleSeries": "Serie de velas"
    }
  },
  "smaIndicator": {
    "label": "SMA",
    "description": "Media móvil simple: el promedio de los últimos N cierres. Úsala para ver la dirección general de la tendencia. Los primeros N-1 días no tienen valor y se omiten.",
    "inputs": {
      "priceSeries": "Serie de precios"
    },
    "outputs": {
      "smaSeries": "SMA"
    },
    "fields": {
      "period": "Período (días)"
    }
  },
  "emaIndicator": {
    "label": "EMA",
    "description": "Media móvil exponencial: como la SMA, pero da más peso a los precios recientes y reacciona más rápido. Úsala para detectar antes los cambios de tendencia. Los primeros N-1 días no tienen valor y se omiten.",
    "inputs": {
      "priceSeries": "Serie de precios"
    },
    "outputs": {
      "emaSeries": "EMA"
    },
    "fields": {
      "period": "Período (días)"
    }
  },
  "rsiIndicator": {
    "label": "RSI",
    "description": "Índice de fuerza relativa (Wilder): momentum en una escala de 0 a 100. Por encima de 70 suele leerse como sobrecompra y por debajo de 30 como sobreventa.",
    "inputs": {
      "priceSeries": "Serie de precios"
    },
    "outputs": {
      "rsiValue": "RSI",
      "rsiSeries": "Serie RSI"
    },
    "fields": {
      "period": "Período (días)"
    }
  },
  "forecastNode": {
    "label": "Pronóstico",
    "description": "Proyecta el precio con el modelo elegido y una banda del 95%. El resultado indica si ese modelo superó al pronóstico de «sin cambio» en el pasado de esta serie; es una estimación, no una señal de trading.",
    "inputs": {
      "priceSeries": "Serie de precios"
    },
    "outputs": {
      "forecastSeries": "Pronóstico",
      "expectedReturn": "Retorno mediano pronosticado",
      "skill": "Habilidad vs. sin cambio"
    },
    "fields": {
      "model": "Modelo",
      "steps": "Horizonte (días)"
    },
    "options": {
      "auto": "Automático (mejor mezcla)",
      "drift": "Tendencia (drift)",
      "ar": "Autorregresivo (AR)",
      "meanReversion": "Reversión a la media (Kalman)"
    }
  },
  "kalmanFilter": {
    "label": "Filtro de Kalman",
    "description": "Suaviza el precio con un filtro de Kalman de tendencia local para estimar su nivel subyacente. La desviación es cuánto se aleja el precio de ese nivel; la posición es +1 cuando el precio está por debajo y -1 cuando está por encima. Describe los datos, no es una señal de trading.",
    "inputs": {
      "priceSeries": "Serie de precios"
    },
    "outputs": {
      "smoothed": "Suavizado",
      "deviation": "Desviación %",
      "signal": "Posición vs tendencia"
    },
    "fields": {
      "smoothing": "Suavizado"
    },
    "options": {
      "responsive": "Reactivo",
      "balanced": "Equilibrado",
      "smooth": "Suave"
    }
  },
  "zScore": {
    "label": "Z-Score",
    "description": "Cuántas desviaciones estándar está el precio logarítmico de su propia media móvil en la ventana. Usa la desviación estándar poblacional de la ventana. Por debajo de -2 es inusualmente bajo y por encima de +2 inusualmente alto respecto de su propio historial reciente; describe los datos y no es una valoración ni una señal.",
    "inputs": {
      "priceSeries": "Serie de precios"
    },
    "outputs": {
      "zSeries": "Serie Z-Score",
      "zScore": "Z-Score"
    },
    "fields": {
      "window": "Ventana (días)"
    }
  },
  "normalize": {
    "label": "Rebasar a 100",
    "description": "Rebasa el precio a 100 al inicio de la ventana elegida, para poder comparar activos con precios distintos. También informa la variación en la ventana.",
    "inputs": {
      "priceSeries": "Serie de precios"
    },
    "outputs": {
      "normalized": "Serie rebasada",
      "changePct": "Variación %"
    },
    "fields": {
      "window": "Ventana"
    },
    "options": {
      "ALL": "TODO"
    }
  },
  "fundamentals": {
    "label": "Fundamentales",
    "description": "Fundamentales de la empresa (BPA, valor libro y flujo de caja libre por acción, utilidad neta) tal como se conocían públicamente en una fecha. Deja la fecha vacía para el último dato. Solo tickers que cotizan en EE. UU.",
    "inputs": {
      "symbol": "Símbolo"
    },
    "outputs": {
      "eps": "BPA (12M)",
      "bookValuePerShare": "Valor libro / acción",
      "freeCashFlowPerShare": "FCL / acción",
      "netIncome": "Utilidad neta (12M)",
      "freeCashFlow": "Flujo de caja libre",
      "shares": "Acciones en circulación",
      "coverage": "Cobertura"
    },
    "fields": {
      "asOf": "A la fecha (opcional)"
    }
  },
  "fairValue": {
    "label": "Valor razonable",
    "description": "Una referencia de valoración, no un pronóstico: aplica los múltiplos P/U y P/VL históricos de la propia empresa a sus utilidades y valor libro actuales. El potencial es la brecha entre esa estimación y el precio actual; no se ha demostrado que prediga retornos futuros. Solo tickers que cotizan en EE. UU.",
    "inputs": {
      "symbol": "Símbolo",
      "priceSeries": "Serie de precios"
    },
    "outputs": {
      "fairValue": "Valor razonable",
      "upsidePct": "Potencial %",
      "pe": "P/U (12M)",
      "pb": "P/VL",
      "fairValueSeries": "Serie de valor razonable"
    }
  },
  "compareReference": {
    "label": "Comparar con referencia",
    "description": "Etiqueta el precio como Subvaluado o Sobrevaluado frente a una referencia (valor razonable, una meta, otro precio) dentro de una banda de tolerancia, con la brecha porcentual. Solo descriptivo: no es una recomendación de compra ni de venta.",
    "inputs": {
      "priceSeries": "Serie de precios",
      "reference": "Valor de referencia"
    },
    "outputs": {
      "undervalued": "Subvaluado",
      "overvalued": "Sobrevaluado",
      "diffPct": "Diferencia %",
      "label": "Posición"
    },
    "fields": {
      "band": "Tolerancia (%)"
    }
  },
  "mathOp": {
    "label": "Matemática",
    "description": "Combina dos valores con +, -, × o ÷. Funciona con números, arreglos y series de tiempo (las series se alinean por fecha).",
    "inputs": {
      "operandA": "A",
      "operandB": "B"
    },
    "outputs": {
      "scalar": "Resultado"
    },
    "fields": {
      "op": "Operación"
    }
  },
  "portfolioInput": {
    "label": "Promedio ponderado",
    "description": "Promedio ponderado de varias entradas, como señales de distintos indicadores. Cada entrada tiene un peso; el peso por defecto es 1.",
    "inputs": {
      "in0": "Entrada 1",
      "in1": "Entrada 2"
    },
    "outputs": {
      "scalar": "Promedio ponderado"
    }
  },
  "newsOutput": {
    "label": "Noticias",
    "description": "Obtiene los últimos titulares del símbolo y puntúa su tono; los valores más altos se leen como más positivos. Sirve como contexto junto al precio, no como señal por sí solo.",
    "inputs": {
      "symbol": "Símbolo"
    },
    "outputs": {
      "sentiment": "Sentimiento",
      "count": "Artículos"
    }
  },
  "chartOutput": {
    "label": "Gráfico",
    "description": "Grafica las series conectadas en un gráfico de líneas con eje de fechas. Conecta el precio como serie principal y los indicadores o pronósticos como superposiciones.",
    "inputs": {
      "mainSeries": "Serie principal",
      "overlayA": "Superposición A",
      "overlayB": "Superposición B",
      "overlayC": "Superposición C"
    }
  },
  "candleChart": {
    "label": "Gráfico de velas",
    "description": "Gráfico de velas japonesas con apertura, máximo, mínimo y cierre. Las superposiciones se dibujan sobre las velas, alineadas por fecha.",
    "inputs": {
      "candleSeries": "Serie de velas",
      "overlayA": "Superposición A",
      "overlayB": "Superposición B",
      "overlayC": "Superposición C"
    }
  },
  "display": {
    "label": "Visor",
    "description": "Muestra un único valor: un número con el formato de su unidad, o texto. Conecta la salida de un indicador, cálculo o entrada.",
    "inputs": {
      "value": "Valor"
    }
  },
  "alertOutput": {
    "label": "Chequeo de umbral",
    "description": "Compara un valor con un umbral e informa si la alerta se activó (por encima o por debajo del umbral que definas).",
    "inputs": {
      "value": "Valor"
    },
    "fields": {
      "condition": "Activar cuando",
      "threshold": "Umbral"
    },
    "options": {
      "above": "Sobre el umbral",
      "below": "Bajo el umbral"
    }
  }
}
