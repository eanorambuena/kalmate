export default {
  "currencyInput": {
    "label": "Currency",
    "description": "Pick two currencies (e.g. USD to CLP) to build the ticker for their exchange rate. Connect it to Price Feed to get the rate history.",
    "outputs": {
      "symbol": "Symbol"
    }
  },
  "scalarInput": {
    "label": "Number",
    "description": "A constant number (weight, threshold, coefficient) to feed into calculations.",
    "outputs": {
      "scalar": "Number"
    },
    "fields": {
      "value": "Value"
    }
  },
  "symbolInput": {
    "label": "Symbol",
    "description": "The ticker to analyze (e.g. AAPL, GOOGL). Start here for any stock pipeline.",
    "outputs": {
      "symbol": "Symbol"
    },
    "fields": {
      "symbol": "Ticker"
    }
  },
  "priceFeed": {
    "label": "Price Feed",
    "description": "Fetches the latest price and up to 5 years of daily history for a symbol. The source of all price data.",
    "inputs": {
      "symbol": "Symbol"
    },
    "outputs": {
      "price": "Price",
      "priceSeries": "Price Series",
      "candleSeries": "Candle Series"
    }
  },
  "smaIndicator": {
    "label": "SMA",
    "description": "Simple Moving Average: the average of the last N closes. Use it to see the general trend direction. The first N-1 days have no value and are left out.",
    "inputs": {
      "priceSeries": "Price Series"
    },
    "outputs": {
      "smaSeries": "SMA"
    },
    "fields": {
      "period": "Period (days)"
    }
  },
  "emaIndicator": {
    "label": "EMA",
    "description": "Exponential Moving Average: like SMA but weights recent prices more (alpha = 2/(N+1), seeded with the N-day SMA), so it reacts faster. Use it for earlier trend-change signals. The first N-1 days have no value and are left out.",
    "inputs": {
      "priceSeries": "Price Series"
    },
    "outputs": {
      "emaSeries": "EMA"
    },
    "fields": {
      "period": "Period (days)"
    }
  },
  "rsiIndicator": {
    "label": "RSI",
    "description": "Relative Strength Index (Wilder): momentum on a 0 to 100 scale. Above 70 is often read as overbought, below 30 as oversold.",
    "inputs": {
      "priceSeries": "Price Series"
    },
    "outputs": {
      "rsiValue": "RSI",
      "rsiSeries": "RSI Series"
    },
    "fields": {
      "period": "Period (days)"
    }
  },
  "forecastNode": {
    "label": "Forecast",
    "description": "Projects the price forward with the chosen model and a 95% band. The result says whether that model beat the \"no change\" forecast on this series's past; an estimate, not a trading signal.",
    "inputs": {
      "priceSeries": "Price Series"
    },
    "outputs": {
      "forecastSeries": "Forecast",
      "expectedReturn": "Median Forecast Return",
      "skill": "Skill vs No Change"
    },
    "fields": {
      "model": "Model",
      "steps": "Horizon (days)"
    },
    "options": {
      "auto": "Auto (best blend)",
      "drift": "Trend (drift)",
      "ar": "Autoregressive (AR)",
      "meanReversion": "Mean reversion (Kalman)"
    }
  },
  "kalmanFilter": {
    "label": "Kalman Filter",
    "description": "Smooths the price with a local-trend Kalman filter to estimate its underlying level. Deviation is how far the price sits from that level; Position is +1 when the price is below it and -1 when above. A description of the data, not a trading signal.",
    "inputs": {
      "priceSeries": "Price Series"
    },
    "outputs": {
      "smoothed": "Smoothed",
      "deviation": "Deviation %",
      "signal": "Position vs trend"
    },
    "fields": {
      "smoothing": "Smoothing"
    },
    "options": {
      "responsive": "Responsive",
      "balanced": "Balanced",
      "smooth": "Smooth"
    }
  },
  "zScore": {
    "label": "Z-Score",
    "description": "How many standard deviations the log price sits from its own rolling mean over the window. Uses the population standard deviation of the window. Below -2 means unusually low and above +2 unusually high relative to its own recent history; it describes the data and is not a valuation or a signal.",
    "inputs": {
      "priceSeries": "Price Series"
    },
    "outputs": {
      "zSeries": "Z-Score Series",
      "zScore": "Z-Score"
    },
    "fields": {
      "window": "Window (days)"
    }
  },
  "normalize": {
    "label": "Rebase to 100",
    "description": "Rebases the price to 100 at the start of the chosen window, so assets with different prices can be compared. Also reports the change over the window.",
    "inputs": {
      "priceSeries": "Price Series"
    },
    "outputs": {
      "normalized": "Rebased Series",
      "changePct": "Change %"
    },
    "fields": {
      "window": "Window"
    },
    "options": {
      "ALL": "ALL"
    }
  },
  "fundamentals": {
    "label": "Fundamentals",
    "description": "Company fundamentals (EPS, book value and free cash flow per share, net income) as publicly known on a given date. Leave the date empty for the latest. US-listed tickers only.",
    "inputs": {
      "symbol": "Symbol"
    },
    "outputs": {
      "eps": "EPS (TTM)",
      "bookValuePerShare": "Book Value / Share",
      "freeCashFlowPerShare": "FCF / Share",
      "netIncome": "Net Income (TTM)",
      "freeCashFlow": "Free Cash Flow",
      "shares": "Shares Outstanding",
      "coverage": "Coverage"
    },
    "fields": {
      "asOf": "As of (optional)"
    }
  },
  "fairValue": {
    "label": "Fair Value",
    "description": "A valuation reference, not a forecast: applies the company's own historical P/E and P/B multiples to today's earnings and book value. Upside is the gap between that estimate and the current price; it has not been shown to predict future returns. US-listed tickers only.",
    "inputs": {
      "symbol": "Symbol",
      "priceSeries": "Price Series"
    },
    "outputs": {
      "fairValue": "Fair Value",
      "upsidePct": "Upside %",
      "pe": "P/E (TTM)",
      "pb": "P/B",
      "fairValueSeries": "Fair Value Series"
    }
  },
  "compareReference": {
    "label": "Compare to Reference",
    "description": "Labels the price Undervalued or Overvalued against a reference (fair value, a target, another price) within a tolerance band, with the percentage gap. Descriptive only: not a buy or sell recommendation.",
    "inputs": {
      "priceSeries": "Price Series",
      "reference": "Reference Value"
    },
    "outputs": {
      "undervalued": "Undervalued",
      "overvalued": "Overvalued",
      "diffPct": "Difference %",
      "label": "Position"
    },
    "fields": {
      "band": "Tolerance (%)"
    }
  },
  "mathOp": {
    "label": "Math",
    "description": "Combines two values with +, -, × or ÷. Works on numbers, arrays and time series (series are matched by date).",
    "inputs": {
      "operandA": "A",
      "operandB": "B"
    },
    "outputs": {
      "scalar": "Result"
    },
    "fields": {
      "op": "Operation"
    }
  },
  "portfolioInput": {
    "label": "Weighted Average",
    "description": "Weighted average of several inputs, such as signals from different indicators. Each input has a weight; the default weight is 1.",
    "inputs": {
      "in0": "Input 1",
      "in1": "Input 2"
    },
    "outputs": {
      "scalar": "Weighted Average"
    }
  },
  "newsOutput": {
    "label": "News",
    "description": "Fetches the latest headlines for the symbol and scores their tone; higher values read as more positive. Useful as context next to the price, not as a signal on its own.",
    "inputs": {
      "symbol": "Symbol"
    },
    "outputs": {
      "sentiment": "Sentiment",
      "count": "Articles"
    }
  },
  "chartOutput": {
    "label": "Chart",
    "description": "Plots connected series on a line chart with a date axis. Connect the price as the main series and indicators or forecasts as overlays.",
    "inputs": {
      "mainSeries": "Main Series",
      "overlayA": "Overlay A",
      "overlayB": "Overlay B",
      "overlayC": "Overlay C"
    }
  },
  "candleChart": {
    "label": "Candle Chart",
    "description": "Japanese candlestick chart of open, high, low and close. Overlays are drawn over the candles, aligned by date.",
    "inputs": {
      "candleSeries": "Candle Series",
      "overlayA": "Overlay A",
      "overlayB": "Overlay B",
      "overlayC": "Overlay C"
    }
  },
  "display": {
    "label": "Display",
    "description": "Shows a single value: a number formatted by its unit, or text. Connect the output of an indicator, calculation or input.",
    "inputs": {
      "value": "Value"
    }
  },
  "alertOutput": {
    "label": "Threshold check",
    "description": "Checks a value against a threshold and reports whether the alert is triggered (above or below the threshold you set).",
    "inputs": {
      "value": "Value"
    },
    "fields": {
      "condition": "Trigger when",
      "threshold": "Threshold"
    },
    "options": {
      "above": "Above threshold",
      "below": "Below threshold"
    }
  }
}
