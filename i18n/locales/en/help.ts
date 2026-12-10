// Plain-language "what is this / how to read it" hints (components/help/HelpHint.vue).
// Descriptive only: never tell the reader to buy, sell or invest.
export default {
  "readPost": "Learn more in the guide →",
  "notAdvice": "Educational information only, not investment advice. Past behavior does not predict future results.",
  "kalman": {
    "summary": "How to read this panel",
    "body": "The gray line is the real price. The green line is a smoothed \"trend\" that filters out day-to-day noise. The shaded area shows where the price could land in the next few days if recent behavior continues: wide means uncertain, narrow means calmer. The text below the chart shows how well past forecasts of this kind actually worked for this stock, so you can judge how much to trust it.",
    "terms": [
      { "term": "Vs. trend", "def": "Whether today's price sits above or below the smoothed trend. It describes the present; it is not a prediction." },
      { "term": "Forecast", "def": "The model's middle estimate for the price a few days ahead. Real prices often end up elsewhere inside (or outside) the band." },
      { "term": "95% band", "def": "The range the model expects the price to stay within about 95 times out of 100, based on past volatility." },
      { "term": "Beat \"no change\"", "def": "Compares the model with simply assuming tomorrow's price equals today's. If it does not beat that, treat the forecast with extra caution." }
    ]
  },
  "fundamentals": {
    "summary": "What do these numbers mean?",
    "body": "These figures come from the company's official reports to the SEC (the US market regulator). They describe the business itself, not its share price.",
    "terms": [
      { "term": "EPS", "def": "Earnings per share: the company's profit divided by the number of shares. Negative means a loss." },
      { "term": "Book value / share", "def": "What the company owns minus what it owes, per share." },
      { "term": "Free cash flow (FCF)", "def": "Cash left after paying for operations and investments. It shows how much cash the business generates." },
      { "term": "Shareholders' equity", "def": "Total assets minus total liabilities." },
      { "term": "Shares outstanding", "def": "How many shares exist. If it grows over time, each share represents a smaller slice of the company." }
    ]
  },
  "quote": {
    "summary": "What do these terms mean?",
    "body": "A quick guide to the numbers at the top of this page.",
    "terms": [
      { "term": "Prev Close", "def": "The price at the end of the previous trading day. Today's change is measured from it." },
      { "term": "Volume", "def": "How many shares changed hands today. Unusually high volume means more activity than normal." },
      { "term": "Mkt Cap", "def": "Market capitalization: share price times number of shares, i.e. what the market values the whole company at (B = billion, T = trillion)." },
      { "term": "52W High / Low", "def": "The highest and lowest price over the last 52 weeks (one year)." }
    ]
  },
  "portfolio": {
    "summary": "What is this page for?",
    "body": "Keep track of the stocks you already own in one place. Add each holding with the number of shares and the price you paid, and Kalmate shows its current value and your gain or loss. Nothing is bought or sold here: it is a tracker only, and your broker is not connected.",
    "terms": [
      { "term": "AVG $", "def": "The average price you paid per share. If you bought at different prices, enter the average." },
      { "term": "P&L", "def": "Profit and loss: current value minus what you paid. It is \"unrealized\" until you actually sell." }
    ]
  },
  "alerts": {
    "summary": "How do alerts work?",
    "body": "Pick a stock and a price level, and Kalmate notifies you when the price crosses it while this tab is open. Example: an alert on AAPL \"above 250\" fires when Apple trades above 250. Alerts are reminders to take a look, not signals to trade."
  }
}
